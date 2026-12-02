import type { Event } from '#generated/prisma/client.js';
import { localesForCountries } from '@camp-registration/common/locales';
import type { Translatable } from '@camp-registration/common/entities';
import { untranslated } from '@camp-registration/common/utils';

/** The locales a event can actually render, derived from its countries. */
export function eventLocales(event: Event): string[] {
  return localesForCountries(event.countries);
}

/**
 * Narrows a translated seed value to the locales the event offers, so no event
 * carries a translation it can never display. A plain seed string is stored as
 * untranslated text, as the editor would store it.
 */
export function forLocales(
  value: string | Record<string, string>,
  locales: string[],
): Translatable {
  if (typeof value === 'string') {
    return untranslated(value);
  }

  const entries = locales
    .filter((locale) => locale in value)
    .map((locale) => [locale, value[locale]] as const);

  if (entries.length === 0) {
    // The seed data has nothing for this event's languages — fall back to one
    // text rather than storing translations nobody will see.
    return untranslated(value.en ?? Object.values(value)[0]!);
  }

  return Object.fromEntries(entries as [string, string][]);
}
