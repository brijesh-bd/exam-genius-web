import { I18nKey } from '../core/i18n/i18n';
import { IconName } from '../shared/ui/icon';

export interface NavItem {
  path: string;
  label: I18nKey;
  /** Shorter label for the mobile bottom bar, if the full one is long. */
  short?: I18nKey;
  icon: IconName;
  exact: boolean;
  /** Also active on these URL prefixes (e.g. "My exam" on any exam page). */
  activeOn?: readonly string[];
}

/** Sidebar and mobile bottom bar: the same four items. */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'nav.home', icon: 'home', exact: true },
  // Redirects to the last opened exam page (else the exam picker).
  { path: '/my-exam', label: 'nav.myExam', icon: 'graduation', exact: false, activeOn: ['/exams'] },
  { path: '/library', label: 'nav.library', short: 'nav.libraryShort', icon: 'library', exact: false },
  { path: '/profile', label: 'nav.profile', icon: 'user', exact: false },
];
