import en from './en.json';
import hi from './hi.json';

/** Every UI text key; en.json is the reference. */
export type I18nKey = keyof typeof en;

export const EN: Record<I18nKey, string> = en;
/** Typed against EN: a key missing from hi.json fails the build. */
export const HI: Record<I18nKey, string> = hi;
