import { I18nKey } from '../../core/i18n/i18n';

export type StrengthScore = 0 | 1 | 2 | 3 | 4;

/**
 * A simple, explainable score (a hint only; the backend enforces 8–128 chars).
 * 0 = empty, 1 = weak (< 8 chars), 2 = fair, 3 = good, 4 = strong.
 */
export function passwordStrength(pw: string): StrengthScore {
  if (!pw) return 0;
  if (pw.length < 8) return 1;
  let variety = 0;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) variety++;
  if (/\d/.test(pw)) variety++;
  if (/[^A-Za-z0-9]/.test(pw)) variety++;
  if (pw.length >= 12) variety++;
  if (variety >= 3) return 4;
  if (variety >= 1) return 3;
  return 2;
}

export const STRENGTH_LABEL: Record<Exclude<StrengthScore, 0>, I18nKey> = {
  1: 'strength.weak',
  2: 'strength.fair',
  3: 'strength.good',
  4: 'strength.strong',
};
