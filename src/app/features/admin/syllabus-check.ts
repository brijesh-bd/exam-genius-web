import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { AUDIT_SECTIONS, AuditDetail, AuditSection } from '../../core/api/audit.models';
import { AuditApi } from '../../core/api/audit.service';
import { LanguageService } from '../../core/i18n/language.service';
import { Load, loader, toLoad } from '../../shared/load';
import { Icon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { SECTION_KEYS, issueTotal, subjectName, titleOf } from './audit-logic';

/**
 * "सिलेबस जाँचें": the existing syllabus audit for one exam, shown inline.
 * Subjects with issues can be opened to list the problem nodes.
 */
@Component({
  selector: 'app-syllabus-check',
  imports: [Icon, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" role="region" aria-labelledby="sc-title">
      <header class="top">
        <h2 id="sc-title"><ui-icon name="layers" [size]="18" />{{ t('gen.checkTitle') }}</h2>
        <button type="button" class="close" [attr.aria-label]="t('common.close')" (click)="closed.emit()">
          <ui-icon name="x" [size]="18" />
        </button>
      </header>
      @let s = rows.state();
      @if (s.status === 'loading') {
        <ui-skeleton height="80px" radius="var(--radius-md)" />
      } @else if (s.status === 'error') {
        <p class="err" role="alert"><ui-icon name="alert" [size]="16" />{{ i18n.apiError(s.error) }}</p>
      } @else if (!mine().length) {
        <p class="muted">{{ t('audit.nothing') }}</p>
      } @else {
        <ul class="rows">
          @for (r of mine(); track r.subjectId) {
            @let n = total(r);
            <li>
              <button type="button" class="row" [disabled]="!n" [attr.aria-expanded]="open() === r.subjectId" (click)="toggle(r.subjectId)">
                <span class="name">{{ subject(r) }}</span>
                @if (n) {
                  <span class="badge bad"><ui-icon name="alert" [size]="14" />{{ t('audit.issueCount', { count: i18n.number(n) }) }}</span>
                } @else {
                  <span class="badge ok"><ui-icon name="check" [size]="14" />{{ t('audit.clean') }}</span>
                }
              </button>
              @if (open() === r.subjectId) {
                @let d = detail();
                @if (!d || d.status === 'loading') {
                  <ui-skeleton height="48px" />
                } @else if (d.status === 'error') {
                  <p class="err">{{ i18n.apiError(d.error) }}</p>
                } @else {
                  @for (sec of sectionsOf(d.data); track sec) {
                    <div class="sec">
                      <h3>{{ t(sectionKey(sec)) }}</h3>
                      <ul>
                        @for (x of d.data.sections[sec]; track x.nodeId) {
                          <li>{{ title(x) }}@if (x.extra) { <span class="muted"> · {{ x.extra }}</span> }</li>
                        }
                      </ul>
                    </div>
                  }
                  @for (p of d.data.problems; track $index) {
                    <p class="err">{{ p }}</p>
                  }
                }
              }
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .panel { display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-4); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); }
    .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
    h2 { display: flex; gap: var(--space-2); align-items: center; margin: 0; font-size: var(--fs-base); }
    h3 { margin: var(--space-2) 0 var(--space-1); font-size: var(--fs-sm); }
    .close { display: grid; place-items: center; width: 44px; height: 44px; color: var(--color-text-muted); background: none; border: 0; border-radius: var(--radius-md); cursor: pointer; }
    .rows { display: flex; flex-direction: column; gap: var(--space-2); margin: 0; padding: 0; list-style: none; }
    .row { display: flex; width: 100%; min-height: 44px; gap: var(--space-2); align-items: center; justify-content: space-between; padding: 0 var(--space-3); font: inherit; color: var(--color-text); text-align: start; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer; }
    .row:disabled { cursor: default; }
    .badge { display: inline-flex; gap: var(--space-1); align-items: center; font-size: var(--fs-xs); font-weight: 600; }
    .badge.bad { color: var(--color-danger-ink); }
    .badge.ok { color: var(--color-success-ink); }
    .sec ul { margin: 0; padding-inline-start: 1.2em; font-size: var(--fs-sm); }
    .muted { margin: 0; font-size: var(--fs-sm); color: var(--color-text-muted); }
    .err { display: flex; gap: var(--space-2); align-items: center; margin: 0; font-size: var(--fs-sm); color: var(--color-danger-ink); }
  `,
})
export class SyllabusCheck {
  private readonly api = inject(AuditApi);
  protected readonly i18n = inject(LanguageService);
  protected readonly t = this.i18n.t.bind(this.i18n);
  protected readonly total = issueTotal;

  readonly examId = input.required<string>();
  readonly closed = output<void>();

  protected readonly rows = loader(computed(() => true), () => this.api.overview());
  protected readonly mine = computed(() => {
    const s = this.rows.state();
    return s.status === 'ok' ? s.data.filter((r) => r.examId === this.examId()) : [];
  });

  protected readonly open = signal<string | null>(null);
  protected readonly detail = signal<Load<AuditDetail> | null>(null);

  protected toggle(subjectId: string): void {
    if (this.open() === subjectId) {
      this.open.set(null);
      return;
    }
    this.open.set(subjectId);
    this.detail.set(null);
    toLoad(this.api.detail(this.examId(), subjectId)).subscribe((d) => {
      if (this.open() === subjectId) this.detail.set(d);
    });
  }

  protected subject(r: Parameters<typeof subjectName>[0]): string {
    return subjectName(r, this.i18n.lang());
  }

  protected title(n: { titleEn: string; titleHi: string }): string {
    return titleOf(n, this.i18n.lang());
  }

  protected sectionsOf(d: AuditDetail): AuditSection[] {
    return AUDIT_SECTIONS.filter((s) => d.sections[s]?.length);
  }

  protected sectionKey(s: AuditSection) {
    return SECTION_KEYS[s];
  }
}
