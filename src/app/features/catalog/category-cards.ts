import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { I18nKey } from '../../core/i18n/i18n';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../../core/api/catalog.service';
import { LanguageService } from '../../core/i18n/language.service';
import { categoryIcon, categoryLine, categoryName } from '../../shared/catalog-ui';
import { loader } from '../../shared/load';
import { Icon, IconName } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StateMessage } from '../../shared/ui/state-message';

type Tint = 'violet' | 'amber' | 'sky' | 'green';

/** Card colour per exam category (dashboard design). */
const CATEGORY_TINT: Record<string, Tint> = { railway: 'violet', ssc: 'amber', banking: 'sky' };

interface ModuleTile {
  tint: Tint;
  title: I18nKey;
  sub: I18nKey;
  icon: IconName;
  link: string | null;
}

/** Same module tiles as the Flutter dashboard, after the categories. */
const MODULES: ModuleTile[] = [
  { tint: 'green', title: 'home.mockTests', sub: 'home.mockTestsSub', icon: 'clipboard', link: '/mock-tests' },
  { tint: 'violet', title: 'home.studyNotes', sub: 'home.studyNotesSub', icon: 'book', link: '/notes' },
  { tint: 'sky', title: 'home.pyp', sub: 'home.pypSub', icon: 'fileText', link: null },
];

/**
 * The category cards (SSC, Railway, Banking) from GET /exams; with
 * `modules`, also Mock Tests, AI Study Notes and Previous Year Papers.
 */
@Component({
  selector: 'app-category-cards',
  imports: [RouterLink, Icon, Skeleton, StateMessage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let s = cats.state();
    @if (s.status === 'loading') {
      <div class="grid" aria-busy="true">
        @for (k of [1, 2, 3]; track k) {
          <ui-skeleton height="132px" radius="var(--radius-lg)" />
        }
      </div>
    } @else if (s.status === 'error') {
      <ui-state variant="error" icon="alert" [title]="t('common.loadError')" [retryLabel]="t('common.retry')"
                (retry)="cats.reload()" />
    } @else if (!s.data.length) {
      <ui-state icon="graduation" [title]="t('category.empty')" />
    } @else {
      <ul class="grid">
        @for (c of s.data; track c.id) {
          <li>
            <a class="card" [attr.data-tint]="tint(c.id)" [routerLink]="['/exams', c.id]">
              <span class="icon"><ui-icon [name]="icon(c.id)" [size]="28" /></span>
              <span class="text">
                <strong>{{ name(c) }}</strong>
                <span class="line" lang="en">{{ line(c) }}</span>
                <span class="count">{{ t('cat.examCount', { n: i18n.number(c.exams.length) }) }}</span>
              </span>
              <ui-icon class="chev" name="chevronRight" />
              <ui-icon class="watermark" [name]="icon(c.id)" [size]="96" />
            </a>
          </li>
        }
        @if (modules()) {
          @for (m of moduleTiles; track m.title) {
            <li>
              @if (m.link) {
                <a class="card module" [attr.data-tint]="m.tint" [routerLink]="m.link">
                  <span class="icon"><ui-icon [name]="m.icon" [size]="28" /></span>
                  <span class="text">
                    <strong>{{ t(m.title) }}</strong>
                    <span class="line">{{ t(m.sub) }}</span>
                  </span>
                  <ui-icon class="chev" name="chevronRight" />
                  <ui-icon class="watermark" [name]="m.icon" [size]="96" />
                </a>
              } @else {
                <div class="card module soon" [attr.data-tint]="m.tint" aria-disabled="true">
                  <span class="icon"><ui-icon [name]="m.icon" [size]="28" /></span>
                  <span class="text">
                    <strong>{{ t(m.title) }}</strong>
                    <span class="line">{{ t(m.sub) }}</span>
                    <span class="count">{{ t('home.comingSoon') }}</span>
                  </span>
                  <ui-icon class="watermark" [name]="m.icon" [size]="96" />
                </div>
              }
            </li>
          }
        }
      </ul>
    }
  `,
  styleUrl: './category-cards.scss',
})
export class CategoryCards {
  private readonly catalog = inject(CatalogService);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  /** Also show the module tiles (home dashboard, like the Flutter app). */
  readonly modules = input(false);
  protected readonly moduleTiles = MODULES;
  protected tint(id: string): Tint {
    return CATEGORY_TINT[id] ?? 'violet';
  }
  protected readonly cats = loader(signal(true), () => this.catalog.categories());
  protected readonly icon = categoryIcon;
  protected readonly line = categoryLine;
  protected name(c: { id: string; name: string }): string {
    return categoryName(c, this.t);
  }
}
