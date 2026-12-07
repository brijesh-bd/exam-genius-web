import { parseAuditDetail, parseAuditRow } from '../../core/api/audit-parse';
import { auditExamsOf, auditTotals, categoriesOf, filterAuditRows, issueTotal, safeUrl, titleOf } from './audit-logic';

const rows = [
  parseAuditRow({
    categoryId: 'ssc', examId: 'ssc_cgl', examName: 'SSC CGL', subjectId: 'ga',
    subjectName: { en: 'General Awareness', hi: 'सामान्य जागरूकता' },
    counts: { chapters: 9, topics: 47, leaves: 502 }, status: { official: 8, supplementary: 723 },
    issues: { titleProblems: 1 },
  }),
  parseAuditRow({
    categoryId: 'banking', examId: 'ibps_po', examName: 'IBPS PO', subjectId: 'ga',
    subjectName: { en: 'General Awareness' }, counts: { chapters: 6 }, status: { unverified: 2, draft: 1 }, issues: {},
  }),
];

describe('audit logic', () => {
  it('parses rows with fallbacks', () => {
    expect(rows[1].subjectHi).toBe('ga');
    expect(issueTotal(rows[0])).toBe(1);
  });

  it('filters and totals', () => {
    const q = { text: '', category: null, exam: null, issuesOnly: false, lang: 'en' };
    expect(filterAuditRows(rows, { ...q, issuesOnly: true }).map((r) => r.examId)).toEqual(['ssc_cgl']);
    expect(filterAuditRows(rows, { ...q, text: 'जागरूकता', lang: 'hi' }).length).toBe(1);
    expect(filterAuditRows(rows, { ...q, category: 'banking' }).map((r) => r.examId)).toEqual(['ibps_po']);
    expect(categoriesOf(rows)).toEqual(['ssc', 'banking']);
    expect(auditExamsOf(rows, null)).toEqual(['IBPS PO', 'SSC CGL']);
    expect(auditTotals(rows)).toEqual({ trees: 2, exams: 2, chapters: 15, issues: 1, official: 8, unverified: 3 });
  });

  it('parses a detail with every section', () => {
    const d = parseAuditDetail({
      chapters: [{ nodeId: 'ga.h', titleEn: 'History', titleHi: 'इतिहास', status: 'official', sources: [{ id: 's1' }] }],
      titleProblems: [{ nodeId: 'x', titleEn: 'T', issues: ['hi_not_devanagari'] }],
      duplicates: [{ title: 'Dup', nodeIds: ['a', 'b'] }],
      superseded: [{ nodeId: 'y', supersededBy: 'z' }],
      unknownSources: ['bad'],
    });
    expect(d.chapters[0].sources).toEqual(['s1']);
    expect(d.sections.titleProblems[0].extra).toBe('hi_not_devanagari');
    expect(d.sections.duplicates[0].nodeId).toBe('a  ·  b');
    expect(d.sections.superseded[0].extra).toBe('→ z');
    expect(d.sections.retired).toEqual([]);
    expect(d.unknownSources).toEqual(['bad']);
    expect(titleOf(d.chapters[0].node, 'hi')).toBe('इतिहास');
  });

  it('only links http(s) urls', () => {
    expect(safeUrl('https://ssc.gov.in')).toBe('https://ssc.gov.in');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
  });
});
