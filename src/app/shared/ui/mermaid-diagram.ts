import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../../core/theme/theme.service';

type MermaidApi = typeof import('mermaid').default;

/* ---------- Trusted Types (see the CSP in index.html) ---------- */

interface HtmlPolicy {
  createHTML(s: string): string;
}
interface PolicyFactory {
  createPolicy(name: string, rules: { createHTML: (s: string) => string | null }): HtmlPolicy;
}

let svgPolicy: HtmlPolicy | null = null;
let policiesReady = false;

/**
 * The page's CSP only accepts trusted values where HTML strings are parsed.
 * Mermaid writes its style text as a plain string, so the "default" policy
 * lets text through that has no "<" (it cannot create an element) and refuses
 * the rest. The finished SVG is parsed by safeSvg through its own policy.
 */
function ensurePolicies(): void {
  if (policiesReady) return;
  policiesReady = true;
  const tt = (globalThis as { trustedTypes?: PolicyFactory }).trustedTypes;
  if (!tt) return;
  svgPolicy = tt.createPolicy('eg-diagram', { createHTML: (s) => s });
  tt.createPolicy('default', { createHTML: (s) => (s.includes('<') ? null : s) });
}

/* ---------- Mermaid ---------- */

let loading: Promise<MermaidApi> | null = null;
let seq = 0;
/** Diagrams are drawn one after the other: Mermaid's settings are global. */
let queue: Promise<unknown> = Promise.resolve();

/** Loads `mermaid` on first use only (its own lazy chunk). */
function loadMermaid(): Promise<MermaidApi> {
  ensurePolicies();
  loading ??= import('mermaid').then(
    (m) => m.default,
    (e: unknown) => {
      loading = null; // e.g. offline: the next diagram tries again
      throw e;
    },
  );
  return loading;
}

/** Mermaid colours from the app's tokens, for the theme shown now. */
function themeConfig(dark: boolean): Parameters<MermaidApi['initialize']>[0] {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string): string => css.getPropertyValue(name).trim();
  return {
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    // SVG text labels only (no HTML inside foreignObject).
    htmlLabels: false,
    flowchart: { htmlLabels: false, useMaxWidth: true, nodeSpacing: 32, rankSpacing: 40 },
    fontFamily: v('--font-sans'),
    theme: 'base',
    themeVariables: {
      darkMode: dark,
      fontFamily: v('--font-sans'),
      fontSize: '16px',
      background: v('--color-surface'),
      primaryColor: v('--color-primary-soft'),
      primaryTextColor: v('--color-text'),
      primaryBorderColor: v('--color-primary'),
      secondaryColor: v('--color-bg'),
      tertiaryColor: v('--color-bg'),
      lineColor: v('--color-text-muted'),
      textColor: v('--color-text'),
      titleColor: v('--color-text'),
      edgeLabelBackground: v('--color-surface'),
      clusterBkg: v('--color-bg'),
      clusterBorder: v('--color-border-strong'),
    },
  };
}

/** Labels are measured while drawing: their fonts (Devanagari too) must be there first. */
async function loadFonts(text: string): Promise<void> {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim();
  await Promise.race([
    document.fonts?.load(`16px ${family}`, text).catch(() => []),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
}

function draw(src: string, dark: boolean): Promise<string> {
  const job = queue.then(async () => {
    const api = await loadMermaid();
    await loadFonts(src);
    api.initialize(themeConfig(dark));
    return (await api.render(`mmd-${++seq}`, src)).svg;
  });
  queue = job.catch(() => undefined);
  return job;
}

/**
 * Parses mermaid's SVG output (strict mode) into an inert document and strips
 * anything active (scripts, event handlers, foreignObject, outside links)
 * before attaching it as DOM nodes. Never uses HTML string sinks on the page.
 */
export function safeSvg(svgText: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(svgPolicy ? svgPolicy.createHTML(svgText) : svgText, 'text/html');
  const root = doc.body.querySelector('svg');
  if (!root) return null;
  for (const el of Array.from(root.querySelectorAll('script, foreignObject, iframe, object, embed'))) el.remove();
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) el.removeAttribute(attr.name);
    }
  }
  return document.importNode(root, true);
}

/** The texts written in a diagram's boxes, in order (its text alternative). */
export function diagramLabels(source: string): string[] {
  const out: string[] = [];
  for (const line of source.split('\n').slice(1)) {
    for (const m of line.matchAll(/[A-Za-z]\w*[[({]+"?([^"[\](){}|]+(?:[^"]*(?="))?)"?[\])}]+/g)) {
      const label = m[1].trim();
      if (label && !out.includes(label)) out.push(label);
    }
  }
  return out;
}

/**
 * A Mermaid diagram in the app's colours, redrawn when the theme changes.
 * Wide diagrams shrink a little to fit and then scroll sideways. One that
 * cannot be drawn takes no space: the student never sees its source, the
 * reason goes to the console.
 */
@Component({
  selector: 'app-mermaid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.gone]': "state() === 'error'" },
  template: `
    <div #host class="diagram" role="img" [attr.aria-label]="alt()" [attr.tabindex]="scrolls() ? 0 : null" [hidden]="state() !== 'ok'"></div>
    @if (state() === 'loading') {
      <div class="placeholder" aria-hidden="true"></div>
    }
  `,
  styles: `
    :host { display: block; }
    :host(.gone) { display: none; }
    .diagram { box-sizing: border-box; width: fit-content; min-width: min(100%, var(--md-measure, 100%)); max-width: 100%; overflow-x: auto; padding: var(--space-3); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .diagram:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .placeholder { height: 160px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
  `,
})
export class MermaidDiagram {
  readonly source = input.required<string>();
  protected readonly state = signal<'loading' | 'ok' | 'error'>('loading');
  protected readonly scrolls = signal(false);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly theme = inject(ThemeService).theme;
  private readonly i18n = inject(LanguageService);

  protected readonly alt = computed(() => this.i18n.t('notes.diagramAlt', { labels: diagramLabels(this.source()).join(', ') }));

  constructor() {
    effect((onCleanup) => {
      const src = this.source();
      const dark = this.theme() === 'dark';
      const el = this.host().nativeElement;
      let live = true;
      onCleanup(() => (live = false));
      if (!this.browser) return;
      if (!src.trim()) {
        this.fail(src, new Error('empty diagram'));
        return;
      }
      draw(src, dark)
        .then((svg) => {
          if (!live) return;
          const node = safeSvg(svg);
          if (!node) throw new Error('Mermaid returned no SVG');
          this.fit(node);
          el.replaceChildren(node);
          this.state.set('ok');
          requestAnimationFrame(() => {
            const extra = el.scrollWidth - el.clientWidth;
            this.scrolls.set(extra > 1);
            // Top-down trees have their main idea in the middle: start there.
            if (extra > 1 && /^\s*(flowchart|graph)\s+T[DB]\b/.test(src)) el.scrollLeft = extra / 2;
          });
        })
        .catch((e: unknown) => {
          if (live) this.fail(src, e);
        });
    });
  }

  /** Natural size at most, 75% of it at least (12px labels); still wider than the box → it scrolls. */
  private fit(svg: SVGSVGElement): void {
    const width = svg.viewBox.baseVal?.width || 0;
    svg.removeAttribute('height');
    svg.setAttribute('aria-hidden', 'true');
    if (width) svg.setAttribute('width', String(Math.ceil(width)));
    else svg.setAttribute('width', '100%');
    Object.assign(svg.style, { display: 'block', height: 'auto', margin: '0 auto', maxWidth: '100%', minWidth: `${Math.round(width * 0.75)}px` });
  }

  private fail(src: string, error: unknown): void {
    this.state.set('error');
    console.error('[diagram] could not be drawn, hidden from the note:', error, `\n${src}`);
  }
}
