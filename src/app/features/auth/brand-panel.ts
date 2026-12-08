import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nKey } from '../../core/i18n/i18n';
import { LanguageService } from '../../core/i18n/language.service';
import { Icon, IconName } from '../../shared/ui/icon';
import { Logo } from '../../shared/ui/logo';

/** Desktop-only left panel: brand, headline, exams, features, robot art and quick facts. */
@Component({
  selector: 'auth-brand-panel',
  imports: [Icon, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inner">
      <div class="brand-row">
        <ui-logo [inverse]="true" />
        <p class="motto">{{ i18n.t('brand.motto') }}</p>
      </div>

      <div class="hero">
        <div class="copy">
          <h2 class="headline">
            {{ i18n.t('brand.h1a') }}<br />
            {{ i18n.t('brand.h1b') }}
            <span class="ai-pill" lang="en">AI</span>
            {{ i18n.t('brand.h1c') }}
            <ui-icon name="sparkles" [size]="28" />
          </h2>
          <p class="sub">{{ i18n.t('brand.sub') }}</p>

          <ul class="chips" [attr.aria-label]="i18n.t('brand.examsLabel')">
            @for (e of exams; track e.name) {
              <li lang="en"><ui-icon [name]="e.icon" [size]="16" /> {{ e.name }}</li>
            }
            <li><ui-icon name="plus" [size]="16" /> {{ i18n.t('brand.more') }}</li>
          </ul>

          <ul class="features">
            @for (f of features; track f.key) {
              <li>
                <span class="f-icon"><ui-icon [name]="f.icon" [size]="18" /></span>
                {{ i18n.t(f.key) }}
              </li>
            }
          </ul>
        </div>

        <div class="art" aria-hidden="true">
          <span class="float f1"><ui-icon name="chart" [size]="34" /></span>
          <span class="float f2"><ui-icon name="check" [size]="30" /></span>
          <span class="float f3"><ui-icon name="graduation" [size]="30" /></span>
          <img src="images/ai-robot.webp" alt="" width="600" height="400" />
          <span class="halo"></span>
        </div>
      </div>

      <ul class="stats">
        @for (s of stats; track s.title) {
          <li>
            <ui-icon [name]="s.icon" [size]="26" />
            <span><strong>{{ i18n.t(s.title) }}</strong>{{ i18n.t(s.sub) }}</span>
          </li>
        }
      </ul>
    </div>
  `,
  styleUrl: './brand-panel.scss',
})
export class BrandPanel {
  protected readonly i18n = inject(LanguageService);
  protected readonly exams: { name: string; icon: IconName }[] = [
    { name: 'SSC CGL', icon: 'user' },
    { name: 'SSC CHSL', icon: 'user' },
    { name: 'IBPS PO', icon: 'landmark' },
    { name: 'SBI Clerk', icon: 'landmark' },
    { name: 'RRB NTPC', icon: 'train' },
    { name: 'RRB Group D', icon: 'train' },
  ];
  protected readonly features: { icon: IconName; key: I18nKey }[] = [
    { icon: 'book', key: 'brand.f1' },
    { icon: 'target', key: 'brand.f2' },
    { icon: 'chart', key: 'brand.f3' },
  ];
  protected readonly stats: { icon: IconName; title: I18nKey; sub: I18nKey }[] = [
    { icon: 'layers', title: 'brand.st1t', sub: 'brand.st1s' },
    { icon: 'languages', title: 'brand.st2t', sub: 'brand.st2s' },
    { icon: 'sparkles', title: 'brand.st3t', sub: 'brand.st3s' },
    { icon: 'gift', title: 'brand.st4t', sub: 'brand.st4s' },
  ];
}
