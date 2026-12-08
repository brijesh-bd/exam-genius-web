import { NoteContentJson, NoteVisualJson } from '../../core/api/notes.models';

/**
 * A note figure in a form the web can show without drawing: diagrams and
 * flowcharts become labelled steps with their links, charts and graphs become
 * data tables, formulas keep their variables. Invalid figures are dropped.
 */
export type NoteFigure =
  | { kind: 'table'; title: string; caption: string; headers: string[]; rows: string[][] }
  | { kind: 'formula'; title: string; caption: string; expression: string; variables: { symbol: string; meaning: string; unit: string }[] }
  | {
      kind: 'steps';
      title: string;
      caption: string;
      flow: boolean;
      nodes: { label: string; description: string }[];
      links: { from: string; to: string; label: string }[];
    };

const s = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const num = (v: unknown): string => (typeof v === 'number' && Number.isFinite(v) ? String(Math.round(v * 1000) / 1000) : s(v));

/** Visual schema this app understands; newer ones are skipped. */
export const NOTE_VISUAL_SCHEMA = 2;

export function toFigure(json: NoteVisualJson | unknown): NoteFigure | null {
  const m = obj(json);
  const title = s(m['title']);
  const caption = [s(m['caption']), s(m['explanation'])].filter(Boolean).join(' ');
  if (!title || (typeof m['v'] === 'number' && m['v'] > NOTE_VISUAL_SCHEMA)) return null;

  switch (m['kind']) {
    case 'table': {
      const headers = arr(m['columns']).map(s);
      const rows = arr(m['rows']).map((r) => arr(Array.isArray(r) ? r : obj(r)['cells']).map(s));
      if (headers.length < 2 || !rows.length || rows.some((r) => r.length !== headers.length)) return null;
      return { kind: 'table', title, caption, headers, rows };
    }
    case 'formula': {
      const expression = s(m['expression']);
      if (!expression) return null;
      const variables = arr(m['variables'])
        .map(obj)
        .filter((x) => s(x['symbol']))
        .map((x) => ({ symbol: s(x['symbol']), meaning: s(x['meaning']), unit: s(x['unit']) }));
      return { kind: 'formula', title, caption, expression, variables };
    }
    case 'chart': {
      const categories = arr(m['categories']).map(s);
      const series = arr(m['series']).map(obj).filter((x) => Array.isArray(x['data']));
      if (categories.length < 2 || !series.length) return null;
      const unit = s(m['unit']);
      const headers = [s(m['xAxisLabel']) || '', ...series.map((x, i) => s(x['name']) || `${i + 1}`)].map((h, i) =>
        i > 0 && unit ? `${h} (${unit})` : h,
      );
      const rows = categories.map((c, i) => [c, ...series.map((x) => num(arr(x['data'])[i]))]);
      return { kind: 'table', title, caption, headers, rows };
    }
    case 'graph': {
      const curves = arr(m['curves']).map(obj);
      const headers = [s(m['xLabel']) || 'x', s(m['yLabel']) || 'y'];
      const rows: string[][] = [];
      for (const c of curves) {
        for (const p of arr(c['points']).map(obj)) {
          rows.push([num(p['x']), num(p['y']), ...(curves.length > 1 ? [s(c['name'])] : [])]);
        }
      }
      if (rows.length < 2) return null;
      return { kind: 'table', title, caption, headers: curves.length > 1 ? [...headers, ''] : headers, rows };
    }
    case 'diagram':
    case 'flowchart': {
      const nodes = arr(m['nodes']).map(obj);
      const byId = new Map(nodes.map((n) => [s(n['id']), s(n['label'])]));
      if (nodes.length < 2 || [...byId.values()].some((l) => !l) || byId.size !== nodes.length) return null;
      const links = arr(m['edges'])
        .map(obj)
        .filter((e) => byId.has(s(e['from'])) && byId.has(s(e['to'])))
        .map((e) => ({ from: byId.get(s(e['from']))!, to: byId.get(s(e['to']))!, label: s(e['label']) }));
      if (!links.length) return null;
      return {
        kind: 'steps',
        title,
        caption,
        flow: m['kind'] === 'flowchart',
        nodes: nodes.map((n) => ({ label: s(n['label']), description: s(n['description']) })),
        links,
      };
    }
    default:
      return null;
  }
}

// ── Note sections, in the Flutter reading order ────────────────────────────

/** The figures and lists of older (v1) notes, kept at the top level of content. */
export function legacyFigures(c: NoteContentJson): NoteFigure[] {
  const out: NoteFigure[] = [];
  for (const f of c.flowcharts ?? []) {
    const steps = (f.steps ?? []).map(s).filter(Boolean);
    if (steps.length) out.push({ kind: 'steps', title: s(f.title), caption: '', flow: true, nodes: steps.map((label) => ({ label, description: '' })), links: [] });
  }
  for (const g of c.graphs ?? []) {
    const rows = (g.points ?? []).map((p) => [num(p.x), num(p.y)]);
    if (rows.length >= 2) out.push({ kind: 'table', title: s(g.title), caption: s(g.caption), headers: [s(g.xLabel) || 'x', s(g.yLabel) || 'y'], rows });
  }
  for (const ch of c.charts ?? []) {
    const labels = (ch.labels ?? []).map(s);
    const values = ch.values ?? [];
    if (labels.length >= 2 && labels.length === values.length) {
      out.push({ kind: 'table', title: s(ch.title), caption: s(ch.caption), headers: ['', s(ch.unit)], rows: labels.map((l, i) => [l, num(values[i])]) });
    }
  }
  for (const d of c.diagrams ?? []) {
    const nodes = (d.parts ?? []).map((p) => ({ label: s(p.label), description: s(p.description) })).filter((p) => p.label);
    if (nodes.length) out.push({ kind: 'steps', title: s(d.title), caption: s(d.explanation), flow: false, nodes, links: [] });
  }
  for (const t of c.tables ?? []) {
    const headers = (t.headers ?? []).map(s);
    const rows = (t.rows ?? []).map((r) => (r ?? []).map(s));
    if (headers.length && rows.length) out.push({ kind: 'table', title: s(t.title), caption: '', headers, rows });
  }
  return out;
}

export interface NextTopic {
  id: string | null;
  name: string;
}

export function nextTopics(c: NoteContentJson): NextTopic[] {
  return (c.nextTopics ?? [])
    .map((v) => (typeof v === 'string' ? { id: null, name: v.trim() } : { id: v?.id ?? null, name: s(v?.name) }))
    .filter((t) => t.name);
}

/** Section ids shown in the "On this page" list, in reading order, only when present. */
export type SectionId =
  | 'overview'
  | 'objectives'
  | 'explanation'
  | 'timeline'
  | 'concepts'
  | 'examples'
  | 'figures'
  | 'formulas'
  | 'derivations'
  | 'tips'
  | 'mistakes'
  | 'keyPoints'
  | 'keyFacts'
  | 'quickRevision'
  | 'mcqs'
  | 'practice'
  | 'more';

const has = (v: unknown[] | undefined): boolean => !!v?.length;

export function presentSections(c: NoteContentJson): SectionId[] {
  const out: SectionId[] = [];
  if (s(c.overview)) out.push('overview');
  if (has(c.objectives)) out.push('objectives');
  if (has(c.explanation)) out.push('explanation');
  if (has(c.timeline)) out.push('timeline');
  if (has(c.concepts)) out.push('concepts');
  if (has(c.examples) || has(c.codeExamples) || has(c.sqlExamples)) out.push('examples');
  if (legacyFigures(c).length) out.push('figures');
  if (has(c.formulas)) out.push('formulas');
  if (has(c.derivations)) out.push('derivations');
  if (has(c.tips)) out.push('tips');
  if (has(c.mistakes)) out.push('mistakes');
  if (has(c.keyPoints)) out.push('keyPoints');
  if (has(c.keyFacts)) out.push('keyFacts');
  if (has(c.quickRevision)) out.push('quickRevision');
  if (has(c.mcqs)) out.push('mcqs');
  if (has(c.practice)) out.push('practice');
  if (has(c.relatedConcepts) || has(c.furtherLearning) || nextTopics(c).length) out.push('more');
  return out;
}

// ── Generating a note ───────────────────────────────────────────────────────

/** What a note is written for: a flat syllabus topic, or a final-level concept node. */
export interface NotesTarget {
  examId: string;
  scope: 'topic' | 'node';
  id: string;
  subjectId?: string;
  /** Notes style (Flutter kNoteVariants); 'standard' (shared) when absent. */
  variant?: NoteVariant;
}

/** Notes styles, as in the Flutter app; all but 'standard' make a personal copy. */
export const NOTE_VARIANTS = ['standard', 'short', 'detailed', 'exam_focused', 'important_questions', 'quick_revision'] as const;
export type NoteVariant = (typeof NOTE_VARIANTS)[number];
export const isNoteVariant = (v: unknown): v is NoteVariant => NOTE_VARIANTS.includes(v as NoteVariant);

export const notesTargetKey = (t: NotesTarget, lang: string): string =>
  `${t.examId}|${t.scope}|${t.id}|${lang}${t.variant && t.variant !== 'standard' ? '|' + t.variant : ''}`;

/** URL parts for a topic's notes: /notes/:examId/:id?scope=node&subject=… */
export function notesLink(
  examId: string,
  id: string,
  opts: { scope?: 'topic' | 'node'; subjectId?: string } = {},
): { commands: string[]; queryParams: Record<string, string> } {
  const queryParams: Record<string, string> = {};
  if (opts.scope === 'node') queryParams['scope'] = 'node';
  if (opts.subjectId) queryParams['subject'] = opts.subjectId;
  return { commands: ['/notes', examId, id], queryParams };
}

/**
 * Concept-tree prefixes → subject, as in the Flutter app (concept_hierarchy.dart).
 * Syllabus topic and unit ids also contain dots (`quant.number_system`), so
 * only these prefixes mark a concept node.
 */
const CONCEPT_PREFIXES = new Set([
  'rm', 'rr', 'ga', 'gs', 'smb', 'sml', 'smr', 'sq', 'sr', 'en', 'ck', 'st', 'fe', 'jc', 'jl', 'jm',
  'bq', 'br', 'hl', 'ba', 'bc', 'pk', 'cn', 'ph', 'ch', 'bi', 'os', 'db', 'ds', 'al',
]);

/** True for ids of the hierarchical concept syllabus (`ph.optics.1`), not syllabus topics. */
export function isConceptId(id: string): boolean {
  const dot = id.indexOf('.');
  return dot > 0 && CONCEPT_PREFIXES.has(id.slice(0, dot));
}

/** Link options for a topic/node id of a note's subject. */
export function scopeOf(id: string, subjectId: string): { scope?: 'node'; subjectId: string } {
  return isConceptId(id) ? { scope: 'node', subjectId } : { subjectId };
}

/** Path items with a group header where a broad topic's units start (`topic` null for a plain topic). */
export function pathGroups<T extends { topicId: string; topicName: string; unitName: string | null }>(
  items: T[],
): { topic: string | null; items: T[] }[] {
  const groups: { topic: string | null; key: string; items: T[] }[] = [];
  for (const item of items) {
    const key = item.unitName ? item.topicId : `#${groups.length}`;
    const last = groups[groups.length - 1];
    if (last && item.unitName && last.key === key) last.items.push(item);
    else groups.push({ topic: item.unitName ? item.topicName : null, key, items: [item] });
  }
  return groups.map(({ topic, items: list }) => ({ topic, items: list }));
}

/** Where a path item opens: its latest saved note, else the topic's notes page. */
export function itemLink(
  examId: string,
  subjectId: string,
  item: { id: string; latestNoteId: string | null },
): { commands: string[]; queryParams: Record<string, string> } {
  if (item.latestNoteId) return { commands: ['/notes/view', item.latestNoteId], queryParams: {} };
  return notesLink(examId, item.id, scopeOf(item.id, subjectId));
}

export interface Flashcard {
  front: string;
  back: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** Flashcards from a note: each concept (term → definition) and formula (name → expression + meaning). */
export function flashcardsFrom(c: NoteContentJson | null | undefined): Flashcard[] {
  const cards: Flashcard[] = [];
  for (const k of c?.concepts ?? []) {
    const front = str(k?.term);
    const back = str(k?.definition);
    if (front && back) cards.push({ front, back });
  }
  for (const f of c?.formulas ?? []) {
    const name = str(f?.name);
    const meaning = str(f?.meaning);
    const expression = str(f?.expression);
    const front = name || meaning;
    const back = [expression, name && meaning ? meaning : ''].filter(Boolean).join('\n\n');
    if (front && back) cards.push({ front, back });
  }
  return cards;
}

export type RevisionBlockKind = 'keyPoints' | 'quickRevision' | 'formulas' | 'tips' | 'mistakes';

/** The revision view of a note: only the parts worth a last look, in this order. */
export function revisionBlocks(c: NoteContentJson | null | undefined): RevisionBlockKind[] {
  const has = (v: unknown[] | undefined) => (v ?? []).some((x) => (typeof x === 'string' ? x.trim() : x));
  return (['keyPoints', 'quickRevision', 'formulas', 'tips', 'mistakes'] as const).filter((k) => has(c?.[k] as unknown[] | undefined));
}
