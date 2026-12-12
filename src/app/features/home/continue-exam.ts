import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogService } from '../../core/api/catalog.service';
import { Exam } from '../../core/api/api.models';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';
import { EXAM_TABS, ExamTab, examPageLink, loadLastExam } from '../catalog/exam-home-logic';
import { splitLink } from './recent-activity';

const TAB: Record<ExamTab, { label: I18nKey; icon: IconName }> = {
  notes: { label: 'examHome.tabNotes', icon: 'book' },
  revision: { label: 'examHome.tabRevision', icon: 'refresh' },
  practice: { label: 'examHome.tabPractice', icon: 'pencil' },
  mock: { label: 'examHome.tabMock', icon: 'clipboard' },
  full: { label: 'examHome.tabFull', icon: 'clock' },
};

/**
 * Home → the last opened exam with its tabs (Study Notes, Quick Revision,
 * Practice, Mock Test, Full Length Mock Test). Before any exam was opened: a "pick your exam" card.
 */
@Component({
  selector: 'app-continue-exam',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (last) {
      <section class="card" aria-labelledby="continue-title">
        <div class="head">
          <span class="badge"><ui-icon name="graduation" [size]="24" /></span>
          <div class="head-text">
            <h2 id="continue-title">{{ t('home.continueTitle', { exam: examName() }) }}</h2>
            <p>{{ t('home.continueSub') }}</p>
          </div>
          <a class="open" [routerLink]="openLink.path" [queryParams]="openLink.queryParams">
            {{ t('home.openExam') }} <ui-icon name="chevronRight" [size]="16" />
          </a>
        </div>
        <ul class="tiles">
          @for (tile of tiles; track tile.tab) {
            <li>
              <a class="tile" [attr.data-tab]="tile.tab" [routerLink]="tile.path" [queryParams]="tile.queryParams">
                <span class="tile-icon"><ui-icon [name]="tile.icon" [size]="22" /></span>
                <span class="tile-label">{{ t(tile.label) }}</span>
              </a>
            </li>
          }
        </ul>
      </section>
    } @else {
      <section class="card pick" aria-labelledby="pick-title">
        <span class="badge"><ui-icon name="target" [size]="24" /></span>
        <div class="head-text">
          <h2 id="pick-title">{{ t('home.pickTitle') }}</h2>
          <p>{{ t('home.pickText') }}</p>
        </div>
        <a class="open" routerLink="/exams">{{ t('home.pickCta') }} <ui-icon name="chevronRight" [size]="16" /></a>
      </section>
    }
  `,
  styles: `
    :host { display: block; }
    .card {
      display: flex; flex-direction: column; gap: var(--space-5);
      padding: var(--space-5);
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg);
    }
    .card.pick { flex-direction: row; flex-wrap: wrap; align-items: center; }
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-4); }
    .badge {
      display: grid; place-items: center; flex-shrink: 0; width: 48px; height: 48px;
      color: var(--color-on-brand);
      background: linear-gradient(135deg, var(--color-brand-start), var(--color-brand-end));
      border-radius: var(--radius-md);
    }
    .head-text { flex: 1; min-width: 12rem; }
    h2 { margin: 0; font-size: var(--fs-xl); overflow-wrap: anywhere; }
    p { margin: var(--space-1) 0 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
    .open {
      display: inline-flex; align-items: center; gap: var(--space-1);
      min-height: 44px; padding: 0 var(--space-4);
      font-weight: 600; color: var(--color-primary); text-decoration: none;
      background: var(--color-primary-soft); border-radius: var(--radius-full);
    }
    .open:hover { filter: brightness(0.97); }
    .open:focus-visible, .tile:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .tiles {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3);
      grid-auto-rows: 1fr;
      margin: 0; padding: 0; list-style: none;
    }
    .tiles > li { display: grid; }
    @media (min-width: 600px) { .tiles { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
    .tile {
      --tile: var(--color-primary); --tile-soft: var(--color-primary-soft);
      display: flex; flex-direction: column; align-items: flex-start; gap: var(--space-3);
      min-height: 104px; padding: var(--space-4);
      color: var(--color-text); text-decoration: none;
      background: var(--tile-soft); border: 1px solid transparent; border-radius: var(--radius-md);
      transition: border-color 150ms ease-out, transform 150ms ease-out;
    }
    .tile:hover { border-color: var(--tile); transform: translateY(-2px); }
    .tile[data-tab='revision'] { --tile: var(--color-info); --tile-soft: var(--color-info-soft); }
    .tile[data-tab='practice'] { --tile: var(--color-success); --tile-soft: var(--color-success-soft); }
    .tile[data-tab='mock'] { --tile: var(--color-warning); --tile-soft: var(--color-warning-soft); }
    .tile[data-tab='full'] { --tile: var(--color-danger, #dc2626); --tile-soft: var(--color-danger-soft); }
    .tile-icon {
      display: grid; place-items: center; width: 40px; height: 40px;
      color: var(--tile); background: var(--color-surface); border-radius: var(--radius-full);
    }
    .tile-label { font-weight: 600; overflow-wrap: anywhere; }
    @media (prefers-reduced-motion: reduce) { .tile, .tile:hover { transition: none; transform: none; } }
  `,
})
export class ContinueExam {
  private readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly last = loadLastExam();

  private readonly exam = toSignal(
    this.last ? inject(CatalogService).exam(this.last.examId).pipe(catchError(() => of(null))) : of(null),
    { initialValue: null as Exam | null },
  );
  /** Exam name from the catalog; the id until it has loaded. */
  protected readonly examName = computed(() => this.exam()?.name ?? this.last?.examId ?? '');

  private link(tab: ExamTab | null) {
    return splitLink(examPageLink(tab, null, this.last, () => null));
  }
  protected readonly openLink = this.link(null);
  protected readonly tiles = EXAM_TABS.map((tab) => ({ tab, ...TAB[tab], ...this.link(tab) }));
}
