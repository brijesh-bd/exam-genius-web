import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

type MermaidApi = typeof import('mermaid').default;

let loading: Promise<MermaidApi> | null = null;
let seq = 0;

/** Loads `mermaid` on first use only (its own lazy chunk). */
function loadMermaid(): Promise<MermaidApi> {
  loading ??= import('mermaid').then((m) => {
    const api = m.default;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    api.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      theme: dark ? 'dark' : 'neutral',
      // SVG text labels only (no HTML inside foreignObject).
      htmlLabels: false,
      flowchart: { htmlLabels: false },
    });
    return api;
  });
  return loading;
}

/**
 * Parses mermaid's SVG output (strict mode) and strips anything active
 * (scripts, event handlers, foreignObject, javascript: links) before
 * attaching it as DOM nodes. Never uses HTML string sinks.
 */
export function safeSvg(svgText: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) return null;
  for (const el of Array.from(root.querySelectorAll('script, foreignObject, iframe, object, embed'))) el.remove();
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(attr.name);
      else if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) el.removeAttribute(attr.name);
    }
  }
  return document.importNode(root, true) as unknown as SVGSVGElement;
}

/** A ```mermaid block drawn as a diagram; on error the source is shown as text. */
@Component({
  selector: 'app-mermaid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #host class="diagram" role="img" [attr.aria-label]="source()" [hidden]="state() !== 'ok'"></div>
    @if (state() === 'loading') {
      <div class="placeholder" aria-hidden="true"></div>
    } @else if (state() === 'error') {
      <pre class="src"><code>{{ source() }}</code></pre>
    }
  `,
  styles: `
    :host { display: block; }
    .diagram { max-width: 100%; overflow-x: auto; padding: var(--space-3); background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .diagram :is(svg) { display: block; max-width: 100%; height: auto; margin: 0 auto; }
    .placeholder { height: 120px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    .src { margin: 0; padding: var(--space-3); overflow-x: auto; font-size: var(--fs-sm); color: var(--color-text-muted); background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); white-space: pre; }
  `,
})
export class MermaidDiagram {
  readonly source = input.required<string>();
  protected readonly state = signal<'loading' | 'ok' | 'error'>('loading');
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    effect((onCleanup) => {
      const src = this.source();
      const el = this.host().nativeElement;
      let live = true;
      onCleanup(() => (live = false));
      if (!this.browser || !src.trim()) {
        this.state.set('error');
        return;
      }
      this.state.set('loading');
      loadMermaid()
        .then((api) => api.render(`mmd-${++seq}`, src))
        .then(({ svg }) => {
          if (!live) return;
          const node = safeSvg(svg);
          if (!node) throw new Error('bad svg');
          el.replaceChildren(node);
          this.state.set('ok');
        })
        .catch(() => {
          if (live) this.state.set('error');
        });
    });
  }
}
