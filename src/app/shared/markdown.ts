import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toPlainText } from '../core/security/plain-text';
import { MermaidDiagram } from './ui/mermaid-diagram';

/**
 * A small, safe Markdown subset for AI-written notes. It is parsed into plain
 * data and rendered with templates (text nodes only), never as HTML.
 *
 *   # … #####  headings (a short bold-only line is a sub-heading too)
 *   - / * / •  bullets     1. / 1)  numbered steps     > quote
 *   | a | b |  tables      **bold**  *italic*  `code`
 */
export interface Span {
  text: string;
  b?: boolean;
  i?: boolean;
  code?: boolean;
}

export type MdBlock =
  | { t: 'h'; level: number; spans: Span[] }
  | { t: 'p'; spans: Span[] }
  | { t: 'ul' | 'ol'; items: Span[][] }
  | { t: 'quote'; spans: Span[] }
  | { t: 'table'; headers: Span[][]; rows: Span[][][] }
  | { t: 'code'; lang: string; text: string };

const INLINE = /\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|`([^`]+)`/g;

/** `**bold**`, `*italic*` and `` `code` `` → spans (unclosed markers stay text). */
export function inline(text: string): Span[] {
  const out: Span[] = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], b: true });
    else if (m[2] !== undefined) out.push({ text: m[2], i: true });
    else out.push({ text: m[3], code: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

const HEADING = /^(#{1,5})\s+(.+)$/;
const BOLD_LINE = /^\*\*([^*]{2,80})\*\*$/;
const BULLET = /^[-*•]\s+(.+)$/;
const NUMBERED = /^\d{1,3}[.)]\s+(.+)$/;
const FENCE = /^(`{3,}|~{3,})\s*([\w-]*)/;
/** First line of a Mermaid diagram (AI notes sometimes forget the fence or its language). */
const DIAGRAM_START = /^(?:(?:flowchart|graph)\s+(?:TD|TB|BT|LR|RL)\b|(?:sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|mindmap)\s*$)/;
const DIAGRAM_LANGS = new Set(['mermaid', 'flowchart', 'graph', 'mindmap']);
const TABLE_RULE = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;

const cells = (line: string): string[] =>
  line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

/** Removes the common leading indent of the non-blank lines. */
function dedent(lines: string[]): string[] {
  const pads = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)![0].length);
  const cut = pads.length ? Math.min(...pads) : 0;
  return lines.map((l) => l.slice(cut));
}

/** A fenced block; every way a Mermaid diagram is written becomes lang "mermaid". */
function codeBlock(lang: string, info: string, body: string[]): MdBlock {
  const l = lang.toLowerCase();
  // "```mermaid flowchart TD" / "```flowchart TD": the fence line carries the first line.
  const lead = l === 'mermaid' ? info : DIAGRAM_LANGS.has(l) ? `${lang} ${info}`.trim() : '';
  const lines = lead ? [lead, ...body] : body;
  const first = lines.find((x) => x.trim())?.trim() ?? '';
  const diagram = DIAGRAM_LANGS.has(l) || (!l && DIAGRAM_START.test(first));
  return { t: 'code', lang: diagram ? 'mermaid' : l, text: dedent(lines).join('\n') };
}

export function parseMarkdown(source: unknown): MdBlock[] {
  const lines = toPlainText(source).split('\n');
  const out: MdBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ t: 'p', spans: inline(para.join('\n')) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) {
      flush();
      continue;
    }

    // Fenced code: ``` (or ~~~) up to the matching closing fence (or the end).
    const fence = FENCE.exec(t);
    if (fence) {
      flush();
      const mark = fence[1];
      const body: string[] = [];
      const info = t.slice(fence[0].length).trim();
      // Opened and closed on one line.
      if (info.endsWith(mark)) {
        out.push(codeBlock(fence[2], info.slice(0, -mark.length).trim(), []));
        continue;
      }
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(mark)) body.push(lines[i++]);
      out.push(codeBlock(fence[2], info, body));
      continue;
    }

    // A diagram without any fence: up to the next blank line or heading.
    if (DIAGRAM_START.test(t) || (t.toLowerCase() === 'mermaid' && DIAGRAM_START.test(lines[i + 1]?.trim() ?? ''))) {
      flush();
      if (t.toLowerCase() === 'mermaid') i++;
      const body: string[] = [];
      while (i < lines.length && lines[i].trim() && !HEADING.test(lines[i].trim())) body.push(lines[i++]);
      i--;
      out.push({ t: 'code', lang: 'mermaid', text: dedent(body).join('\n') });
      continue;
    }

    // Table: a header row followed by a |---| rule.
    if (t.includes('|') && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1].trim())) {
      flush();
      const headers = cells(t);
      const rows: Span[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|')) {
        const r = cells(lines[i].trim());
        rows.push(headers.map((_, k) => inline(r[k] ?? '')));
        i++;
      }
      i--;
      out.push({ t: 'table', headers: headers.map(inline), rows });
      continue;
    }

    const h = HEADING.exec(t);
    const bold = BOLD_LINE.exec(t);
    if (h || (bold && !/[:：]\s*$/.test(bold[1]))) {
      flush();
      out.push({ t: 'h', level: h ? h[1].length : 4, spans: inline(h ? h[2] : bold![1]) });
      continue;
    }

    if (t.startsWith('>')) {
      flush();
      out.push({ t: 'quote', spans: inline(t.replace(/^>\s?/, '')) });
      continue;
    }

    const bullet = BULLET.exec(t);
    const num = NUMBERED.exec(t);
    if (bullet || num) {
      flush();
      const kind = bullet ? 'ul' : 'ol';
      const last = out.at(-1);
      const item = inline((bullet ?? num)![1]);
      if (last && last.t === kind) last.items.push(item);
      else out.push({ t: kind, items: [item] });
      continue;
    }

    para.push(t);
  }
  flush();
  return out;
}

/** Renders note text (Markdown subset) as safe text nodes. */
@Component({
  selector: 'app-md',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #spans let-s>
      @for (sp of s; track $index) {
        @if (sp.b) {
          <strong>{{ sp.text }}</strong>
        } @else if (sp.i) {
          <em>{{ sp.text }}</em>
        } @else if (sp.code) {
          <code>{{ sp.text }}</code>
        } @else {
          {{ sp.text }}
        }
      }
    </ng-template>

    @for (b of blocks(); track $index) {
      @switch (b.t) {
        @case ('h') {
          <p class="h" [class]="'h' + b.level" role="heading" [attr.aria-level]="headingBase() + Math.min(b.level, 3)">
            <ng-container *ngTemplateOutlet="spans; context: { $implicit: b.spans }" />
          </p>
        }
        @case ('p') {
          <p><ng-container *ngTemplateOutlet="spans; context: { $implicit: b.spans }" /></p>
        }
        @case ('quote') {
          <blockquote><ng-container *ngTemplateOutlet="spans; context: { $implicit: b.spans }" /></blockquote>
        }
        @case ('ul') {
          <ul>
            @for (it of b.items; track $index) {
              <li><ng-container *ngTemplateOutlet="spans; context: { $implicit: it }" /></li>
            }
          </ul>
        }
        @case ('ol') {
          <ol>
            @for (it of b.items; track $index) {
              <li><ng-container *ngTemplateOutlet="spans; context: { $implicit: it }" /></li>
            }
          </ol>
        }
        @case ('code') {
          @if (b.lang === 'mermaid') {
            <app-mermaid [source]="b.text" />
          } @else {
            <pre class="code"><code>{{ b.text }}</code></pre>
          }
        }
        @case ('table') {
          <div class="scroll" tabindex="0">
            <table>
              <thead>
                <tr>
                  @for (c of b.headers; track $index) {
                    <th scope="col"><ng-container *ngTemplateOutlet="spans; context: { $implicit: c }" /></th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (r of b.rows; track $index) {
                  <tr>
                    @for (c of r; track $index) {
                      <td><ng-container *ngTemplateOutlet="spans; context: { $implicit: c }" /></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    }
  `,
  imports: [NgTemplateOutlet, MermaidDiagram],
  styles: `
    :host { display: block; line-height: var(--lh-body); overflow-wrap: anywhere; }
    /* --md-measure: longest text line; diagrams may use the whole width. */
    :host > :not(app-mermaid) { max-width: var(--md-measure, none); }
    p, ul, ol, blockquote, .scroll { margin: 0 0 0.75em; }
    p { white-space: pre-line; }
    :host > :last-child { margin-bottom: 0; }
    ul, ol { padding-inline-start: 1.4em; }
    li + li { margin-top: 0.3em; }
    .h { margin: 1em 0 0.4em; font-weight: 700; line-height: var(--lh-heading); }
    .h1, .h2 { font-size: var(--fs-lg); }
    .h3, .h4, .h5 { font-size: var(--fs-base); }
    :host > .h:first-child { margin-top: 0; }
    blockquote { padding: var(--space-2) var(--space-3); border-inline-start: 3px solid var(--color-primary); background: var(--color-primary-soft); border-radius: var(--radius-sm); }
    code { padding: 0 0.3em; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.92em; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
    pre.code { margin: 0 0 0.75em; padding: var(--space-3); overflow-x: auto; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    pre.code code { padding: 0; border: 0; background: none; white-space: pre; }
    app-mermaid { margin: 0 0 0.75em; }
    .scroll { max-width: 100%; overflow-x: auto; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    table { width: 100%; border-collapse: collapse; font-size: var(--fs-sm); }
    th, td { padding: var(--space-2) var(--space-3); text-align: start; vertical-align: top; border-bottom: 1px solid var(--color-border); }
    th { background: var(--color-bg); font-weight: 600; }
    tr:last-child td { border-bottom: 0; }
  `,
})
export class Markdown {
  protected readonly Math = Math;
  readonly text = input<unknown>('');
  /** Level of the heading this text sits under (its own headings go below it). */
  readonly headingBase = input(2);
  protected readonly blocks = computed(() => parseMarkdown(this.text()));
}
