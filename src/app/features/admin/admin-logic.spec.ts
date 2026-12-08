import { PatternStatusRow } from '../../core/api/admin.models';
import {
  adminErrorKey,
  auditActionKey,
  can,
  patternFixes,
  filterAudit,
  filterPatterns,
  isAdmin,
  isSuper,
  negativeSummary,
  num,
  patternCounts,
  patternReason,
  percent,
  roleKey,
} from './admin-logic';

const row = (p: Partial<PatternStatusRow>): PatternStatusRow => ({ examId: 'x', examName: 'X', ...p });

describe('admin logic', () => {
  it('checks access like the server (Super Admin has every permission)', () => {
    const student = { role: 'user', permissions: ['users'] };
    const admin = { role: 'admin', permissions: ['patterns'] };
    const sup = { role: 'super_admin', permissions: [] };
    expect(isAdmin(student)).toBe(false);
    expect(isAdmin(admin)).toBe(true);
    expect(isSuper(admin)).toBe(false);
    expect(can(student, 'users')).toBe(false);
    expect(can(admin, 'patterns')).toBe(true);
    expect(can(admin, 'users')).toBe(false);
    expect(can(sup, 'users')).toBe(true);
    expect(can(null, 'users')).toBe(false);
  });

  it('names roles and pattern reasons', () => {
    expect(roleKey('super_admin')).toBe('admin.roleSuper');
    expect(roleKey('admin')).toBe('admin.roleAdmin');
    expect(roleKey(undefined)).toBe('admin.roleUser');
    const t = (k: string) => `[${k}]`;
    expect(patternReason('NO_PATTERN', t)).toBe('[admin.reasonNoPattern]');
    expect(patternReason('SOMETHING_NEW', t)).toBe('SOMETHING_NEW');
    expect(patternReason(null, t)).toBeNull();
  });

  it('filters and counts patterns', () => {
    const rows = [
      row({ examId: 'cgl', examName: 'SSC CGL', stage: 'Tier 1', verified: true, available: true }),
      row({ examId: 'ntpc', examName: 'RRB NTPC', stage: 'CBT 1', verified: true, available: false }),
      row({ examId: 'po', examName: 'SBI PO', verified: false, available: false }),
    ];
    expect(filterPatterns(rows, 'ready', '').map((r) => r.examId)).toEqual(['cgl']);
    expect(filterPatterns(rows, 'pending', '').map((r) => r.examId)).toEqual(['ntpc', 'po']);
    expect(filterPatterns(rows, 'unverified', '').map((r) => r.examId)).toEqual(['po']);
    expect(filterPatterns(rows, 'all', 'cbt').map((r) => r.examId)).toEqual(['ntpc']);
    expect(patternCounts(rows)).toEqual({ all: 3, ready: 1, pending: 2, unverified: 1 });
  });

  it('summarises negative marking', () => {
    expect(negativeSummary(row({}))).toEqual({ kind: 'none' });
    expect(negativeSummary(row({ sectionDetails: [{ negativePerQuestion: 0 }, {}] }))).toEqual({ kind: 'none' });
    expect(negativeSummary(row({ sectionDetails: [{ negativePerQuestion: 0.5 }, { negativePerQuestion: 0.5 }] }))).toEqual({ kind: 'one', value: 0.5 });
    expect(negativeSummary(row({ sectionDetails: [{ negativePerQuestion: 0.25 }, { negativePerQuestion: 0.5 }] }))).toEqual({ kind: 'varies' });
  });

  it('formats numbers, percents, audit actions and errors', () => {
    expect(num(7.5)).toBe('7.5');
    expect(num(8)).toBe('8');
    expect(num(null)).toBe('—');
    expect(percent(1, 3)).toBe(33);
    expect(percent(1, 0)).toBeNull();
    expect(auditActionKey('change_role')).toBe('admin.actionRole');
    expect(auditActionKey('weird')).toBeNull();
    expect(adminErrorKey('LAST_SUPER_ADMIN')).toBe('admin.errLastSuper');
    expect(adminErrorKey('SELF_STATUS_CHANGE')).toBe('admin.errSelf');
    expect(adminErrorKey(null)).toBeNull();
  });

  it('searches the activity log by admin or user', () => {
    const items = [
      { id: '1', actorName: 'Asha', targetName: 'Ravi' },
      { id: '2', actorName: 'Neha', targetName: 'Asha' },
      { id: '3', actorName: 'Neha', targetName: 'Kiran' },
    ];
    expect(filterAudit(items, 'asha').map((e) => e.id)).toEqual(['1', '2']);
    expect(filterAudit(items, ' ').length).toBe(3);
  });
});

describe('patternFixes', () => {
  const t = (k: string, p: Record<string, string | number> = {}) => `${k}${p['sections'] ? `:${p['sections']}` : ''}`;
  it('gives one reason + fix per problem, naming unmapped sections', () => {
    const rows = patternFixes({ examId: 'x', available: false, problems: ['NOT_VERIFIED', 'UNMAPPED_SECTION'], unmappedSections: ['Basics of Computers'] }, t as never);
    expect(rows).toEqual([
      { reason: 'admin.reasonNotVerified', fix: 'admin.fixNotVerified:Basics of Computers' },
      { reason: 'admin.reasonUnmapped', fix: 'admin.fixUnmapped:Basics of Computers' },
    ]);
    expect(patternFixes({ examId: 'x', available: true }, t as never)).toEqual([]);
    expect(patternFixes({ examId: 'x', available: false, unavailableReason: 'NO_SECTIONS' }, t as never)).toHaveLength(1);
  });
});
