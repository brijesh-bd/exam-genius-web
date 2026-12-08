import { AuditEntry, PatternStatusRow } from '../../core/api/admin.models';
import { I18nKey } from '../../core/i18n/i18n';

/** Role and permissions of the signed-in account (from /auth/me). The server re-checks everything. */
export interface Access {
  role: string;
  permissions: readonly string[];
}

export const isAdmin = (a: Access | null | undefined): boolean => a?.role === 'admin' || a?.role === 'super_admin';
export const isSuper = (a: Access | null | undefined): boolean => a?.role === 'super_admin';
/** Super Admins have every permission. */
export const can = (a: Access | null | undefined, perm: string): boolean =>
  isSuper(a) || (isAdmin(a) && (a?.permissions ?? []).includes(perm));

export function roleKey(role: string | null | undefined): I18nKey {
  if (role === 'super_admin') return 'admin.roleSuper';
  if (role === 'admin') return 'admin.roleAdmin';
  return 'admin.roleUser';
}

export const PERMISSION_KEYS: Record<string, I18nKey> = {
  questions: 'admin.permQuestions',
  papers: 'admin.permPapers',
  patterns: 'admin.permPatterns',
  content: 'admin.permContent',
  analytics: 'admin.permAnalytics',
  users: 'admin.permUsers',
};

/** Why a pattern can't run full-length mocks; unknown codes are shown as sent. */
const REASON_KEYS: Record<string, I18nKey> = {
  NOT_VERIFIED: 'admin.reasonNotVerified',
  MARKING_NOT_VERIFIED: 'admin.reasonMarking',
  NO_SECTIONS: 'admin.reasonNoSections',
  UNMAPPED_SECTION: 'admin.reasonUnmapped',
  NO_PATTERN: 'admin.reasonNoPattern',
};
export function patternReason(code: string | null | undefined, t: (k: I18nKey) => string): string | null {
  if (!code) return null;
  return REASON_KEYS[code] ? t(REASON_KEYS[code]) : code;
}

const FIX_KEYS: Record<string, I18nKey> = {
  NOT_VERIFIED: 'admin.fixNotVerified',
  MARKING_NOT_VERIFIED: 'admin.fixMarking',
  NO_SECTIONS: 'admin.fixNoSections',
  UNMAPPED_SECTION: 'admin.fixUnmapped',
  NO_PATTERN: 'admin.fixNoPattern',
};

/**
 * "Not ready" → one line per problem: what is wrong and what to do about it.
 * Unmapped sections are named. Ready rows give [].
 */
export function patternFixes(
  r: PatternStatusRow,
  t: (k: I18nKey, p?: Record<string, string | number>) => string,
): { reason: string; fix: string }[] {
  if (r.available) return [];
  const codes = r.problems?.length ? r.problems : r.unavailableReason ? [r.unavailableReason] : [];
  return codes.map((code) => ({
    reason: patternReason(code, t) ?? code,
    fix: FIX_KEYS[code]
      ? t(FIX_KEYS[code], { sections: (r.unmappedSections ?? []).join(', ') || '—' })
      : '',
  }));
}

export type PatternFilter = 'all' | 'ready' | 'pending' | 'unverified';

export function filterPatterns(rows: readonly PatternStatusRow[], filter: PatternFilter, text: string): PatternStatusRow[] {
  const q = text.trim().toLowerCase();
  return rows.filter((r) => {
    if (filter === 'ready' && !r.available) return false;
    if (filter === 'pending' && r.available) return false;
    if (filter === 'unverified' && r.verified) return false;
    if (!q) return true;
    return [r.examName, r.examId, r.stage].some((s) => (s ?? '').toLowerCase().includes(q));
  });
}

export function patternCounts(rows: readonly PatternStatusRow[]): Record<PatternFilter, number> {
  return {
    all: rows.length,
    ready: rows.filter((r) => r.available).length,
    pending: rows.filter((r) => !r.available).length,
    unverified: rows.filter((r) => !r.verified).length,
  };
}

/** One negative-marking text for a pattern: none, one value, or "varies by section". */
export function negativeSummary(r: PatternStatusRow): { kind: 'none' } | { kind: 'one'; value: number } | { kind: 'varies' } {
  const values = [...new Set((r.sectionDetails ?? []).map((s) => s.negativePerQuestion ?? 0))];
  if (!values.length || (values.length === 1 && values[0] === 0)) return { kind: 'none' };
  return values.length === 1 ? { kind: 'one', value: values[0] } : { kind: 'varies' };
}

/** 7.5 → "7.5", 8 → "8", missing → "—". */
export const num = (n: number | null | undefined): string => (n == null ? '—' : String(Number(n.toFixed(2))));

export function auditActionKey(action: string | undefined): I18nKey | null {
  if (action === 'change_role') return 'admin.actionRole';
  if (action === 'change_status') return 'admin.actionStatus';
  if (action === 'provision_super_admin' || action === 'provision') return 'admin.actionProvision';
  return null;
}

export function filterAudit(items: readonly AuditEntry[], text: string): AuditEntry[] {
  const q = text.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((e) => [e.actorName, e.targetName, e.targetId].some((s) => (s ?? '').toLowerCase().includes(q)));
}

/** Server refusals for role / status changes, as translated keys. */
const ERROR_KEYS: Record<string, I18nKey> = {
  LAST_SUPER_ADMIN: 'admin.errLastSuper',
  SELF_ROLE_CHANGE: 'admin.errSelf',
  SELF_STATUS_CHANGE: 'admin.errSelf',
  NO_PERMISSION: 'admin.errNoPermission',
  SUPER_ADMIN_ONLY: 'admin.errSuperOnly',
  ADMIN_ONLY: 'admin.deniedBody',
};
export const adminErrorKey = (code: string | null): I18nKey | null => (code ? (ERROR_KEYS[code] ?? null) : null);

/** Whole percent of part / total, or null when total is 0. */
export const percent = (part: number, total: number): number | null => (total > 0 ? Math.round((part * 100) / total) : null);
