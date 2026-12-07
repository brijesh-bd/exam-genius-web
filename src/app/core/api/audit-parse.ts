import { AUDIT_SECTIONS, AuditChapter, AuditDetail, AuditNode, AuditRow, AuditSection } from './audit.models';

/** Loose server JSON → typed audit models (same rules as the Flutter app). */

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const int = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0);
const ints = (v: unknown): Record<string, number> =>
  Object.fromEntries(Object.entries(obj(v)).map(([k, n]) => [k, int(n)]));

function node(v: unknown, extra: string | null = null): AuditNode {
  const j = obj(v);
  return { nodeId: str(j['nodeId']), titleEn: str(j['titleEn']), titleHi: str(j['titleHi']), extra };
}

export function parseAuditRow(v: unknown): AuditRow {
  const j = obj(v);
  const name = obj(j['subjectName']);
  const subjectId = str(j['subjectId']);
  return {
    categoryId: str(j['categoryId']),
    examId: str(j['examId']),
    examName: str(j['examName']) || str(j['examId']),
    subjectId,
    subjectEn: str(name['en']) || subjectId,
    subjectHi: str(name['hi']) || subjectId,
    counts: ints(j['counts']),
    status: ints(j['status']),
    issues: ints(j['issues']),
  };
}

function chapter(v: unknown): AuditChapter {
  const j = obj(v);
  return {
    node: node(j),
    status: str(j['status'], 'draft'),
    leaves: int(j['leaves']),
    topics: int(j['topics']),
    sources: arr(j['sources']).map((s) => str(obj(s)['id'])).filter(Boolean),
    supersededBy: strOrNull(j['supersededBy']),
  };
}

function section(j: Json, key: AuditSection): AuditNode[] {
  const list = arr(j[key]);
  switch (key) {
    case 'titleProblems':
      return list.map((n) => node(n, arr(obj(n)['issues']).map(String).join(', ') || null));
    case 'duplicates':
      return list.map((d) => {
        const t = str(obj(d)['title']);
        return { nodeId: arr(obj(d)['nodeIds']).map(String).join('  ·  '), titleEn: t, titleHi: t, extra: null };
      });
    case 'retired':
      return list.map((n) => {
        const r = strOrNull(obj(n)['replacedBy']);
        return node(n, r ? `→ ${r}` : null);
      });
    case 'superseded':
      return list.map((n) => node(n, `→ ${str(obj(n)['supersededBy'])}`));
    default:
      return list.map((n) => node(n));
  }
}

export function parseAuditDetail(v: unknown): AuditDetail {
  const j = obj(v);
  return {
    counts: ints(j['counts']),
    status: ints(j['status']),
    chapters: arr(j['chapters']).map(chapter),
    sections: Object.fromEntries(AUDIT_SECTIONS.map((k) => [k, section(j, k)])) as Record<AuditSection, AuditNode[]>,
    sources: arr(j['sources']).map((s) => {
      const x = obj(s);
      return {
        id: str(x['id']),
        known: x['known'] === true,
        official: x['official'] === true,
        name: strOrNull(x['name']),
        title: strOrNull(x['title']),
        url: strOrNull(x['url']),
      };
    }),
    problems: arr(j['problems']).map(String),
    unknownSources: arr(j['unknownSources']).map(String),
  };
}
