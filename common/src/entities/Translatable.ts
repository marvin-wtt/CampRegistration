/**
 * The key of a translatable's untranslated text: what every locale without
 * its own entry reads. Never a locale code, so it can't collide with one.
 */
export const DEFAULT_LOCALE_KEY = 'default';

/**
 * Text (or a value) per language, keyed by locale (`en`, `cs`), with
 * `default` for text that isn't translated. Always a record, never a bare
 * value — the same shape as SurveyJS' localizable strings.
 */
export type Translatable<T = string> = Record<string, T>;
