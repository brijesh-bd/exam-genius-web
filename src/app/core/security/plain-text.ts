/**
 * AI-generated content is untrusted. It is only ever rendered as text
 * (interpolation / text nodes), never as HTML, and the sanitizer is never
 * bypassed. `scripts/check-unsafe-html.mjs` enforces this on test and build.
 *
 * This normalises the text before display: drops control and bidi-override
 * characters (used to disguise content) and normalises line breaks.
 */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g;

export function toPlainText(value: unknown, maxLength = 50_000): string {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'string' ? value : String(value);
  return s.replace(/\r\n?/g, '\n').replace(CONTROL, '').slice(0, maxLength);
}

/** Paragraphs split on blank lines; single newlines are kept by CSS (pre-line). */
export function toParagraphs(value: unknown): string[] {
  return toPlainText(value)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}
