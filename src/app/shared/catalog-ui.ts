import { ExamCategory } from '../core/api/api.models';
import { I18nKey } from '../core/i18n/i18n';
import { IconName } from './ui/icon';

/** Look of the known categories (the API sends only id + name). */
const CATEGORY: Record<string, { icon: IconName; name: I18nKey }> = {
  ssc: { icon: 'graduation', name: 'cat.ssc' },
  railway: { icon: 'train', name: 'cat.railway' },
  banking: { icon: 'landmark', name: 'cat.banking' },
};

export function categoryIcon(id: string): IconName {
  return CATEGORY[id]?.icon ?? 'layers';
}

/** Translated name for known categories, else the API name. */
export function categoryName(cat: Pick<ExamCategory, 'id' | 'name'>, t: (k: I18nKey) => string): string {
  const key = CATEGORY[cat.id]?.name;
  return key ? t(key) : cat.name;
}

/** "SSC CGL" → "CGL", "RRB Group D" → "Group D" (like the Flutter app's short names). */
export function shortExamName(name: string): string {
  const short = name.replace(/^(SSC|RRB|RRC)\s+/i, '').trim();
  return short || name;
}

/** First exams of a category as one short line: "CGL, CHSL, MTS, GD…". */
export function categoryLine(cat: ExamCategory, max = 4): string {
  const names = cat.exams.slice(0, max).map((e) => shortExamName(e.name));
  return names.join(', ') + (cat.exams.length > max ? '…' : '');
}
