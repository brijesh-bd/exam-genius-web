import { I18nKey } from '../core/i18n/i18n';
import { IconName } from '../shared/ui/icon';

export interface NavItem {
  path: string;
  label: I18nKey;
  /** Shorter label for the mobile bottom bar, if the full one is long. */
  short?: I18nKey;
  icon: IconName;
  exact: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'nav.home', icon: 'home', exact: true },
  { path: '/practice', label: 'nav.practice', icon: 'pencil', exact: false },
  { path: '/mock-tests', label: 'nav.mock', short: 'nav.mockShort', icon: 'clipboard', exact: false },
  { path: '/notes', label: 'nav.notes', icon: 'fileText', exact: false },
  { path: '/library', label: 'nav.library', short: 'nav.libraryShort', icon: 'library', exact: false },
  { path: '/profile', label: 'nav.profile', icon: 'user', exact: false },
];
