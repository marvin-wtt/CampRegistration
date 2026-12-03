import {
  DEFAULT_LOCALE_KEY,
  type Translatable,
} from '../entities/Translatable.js';
import { COUNTRY_LOCALES, type AppLocale } from '../locales.js';

// Texts are keyed by language (`en`), older event texts by country (`gb`): a
// locale matches both, its own country before others speaking its language.
function localeKeys(locale: string): string[] {
  const normalized = locale.toLowerCase();
  const [language, region] = normalized.split('-');

  if (!language) {
    return [];
  }

  const countries = Object.keys(COUNTRY_LOCALES).filter(
    (country) => COUNTRY_LOCALES[country] === language,
  );
  // The locale can itself be a country code (`cz` → `cs`).
  const ownLocale = COUNTRY_LOCALES[language] as AppLocale | undefined;

  return [
    normalized,
    language,
    ...(ownLocale ? [ownLocale] : []),
    ...(region ? [region] : []),
    ...countries,
  ];
}

const isPresent = <T>(entry: T | undefined): entry is T =>
  entry !== undefined && entry !== null && entry !== '';

/**
 * A `Translatable` in one locale: the locale, its language and the countries
 * writing it, then the untranslated `default`, then the same for the fallback
 * locale, then any value. Empty entries count as missing.
 */
export function translate<T>(
  value: Translatable<T> | null | undefined,
  locale: string,
  fallbackLocale = 'en',
): T | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }

  const entries = new Map(
    Object.entries(value).map(([key, entry]) => [key.toLowerCase(), entry]),
  );
  const keys = [
    ...localeKeys(locale),
    DEFAULT_LOCALE_KEY,
    ...localeKeys(fallbackLocale),
  ];
  for (const key of keys) {
    const entry = entries.get(key);
    if (isPresent(entry)) {
      return entry;
    }
  }

  return Object.values(value).find(isPresent);
}

/** A text that isn't translated: the same in every locale. */
export function untranslated<T>(value: T): Translatable<T> {
  return { [DEFAULT_LOCALE_KEY]: value };
}

/** `fn` applied to every locale's entry. */
export function mapTranslatable<T, U>(
  value: Translatable<T>,
  fn: (value: T) => U,
): Translatable<U> {
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [key, fn(entry)]),
  );
}

/**
 * A SurveyJS localizable text, which SurveyJS stores bare until it is
 * translated, as a `Translatable`.
 */
export function fromSurveyText(value: string | Translatable): Translatable {
  return typeof value === 'string' ? untranslated(value) : value;
}
