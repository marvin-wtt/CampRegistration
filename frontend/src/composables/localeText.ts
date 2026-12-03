import { computed, type Ref, type WritableComputedRef } from 'vue';
import {
  DEFAULT_LOCALE_KEY,
  type Translatable,
} from '@camp-registration/common/entities';

/** The text of one locale; the untranslated text stands for every other. */
export function localeText(
  value: Translatable | null | undefined,
  locale: string,
): string {
  return value?.[locale] || value?.[DEFAULT_LOCALE_KEY] || '';
}

/** Whether a locale has text of its own, not only the untranslated one. */
export function hasOwnLocaleText(
  value: Translatable | null | undefined,
  locale: string,
): boolean {
  return !!value?.[locale]?.trim();
}

/**
 * `value` with one locale's text replaced, or removed when empty. Null once no
 * text is left.
 *
 * Editing one locale turns untranslated text into each of `locales`' own text
 * first, so that locale can differ from — or be cleared apart from — the rest.
 */
export function withLocaleText(
  value: Translatable | null | undefined,
  locale: string,
  text: string,
  locales: readonly string[],
): Translatable | null {
  const current = { ...value };
  const untranslated = current[DEFAULT_LOCALE_KEY];
  if (untranslated !== undefined) {
    for (const other of locales) {
      current[other] ||= untranslated;
    }
    delete current[DEFAULT_LOCALE_KEY];
  }

  // Blank text is no text: the server takes an entry only with text.
  if (text.trim()) {
    current[locale] = text;
  } else {
    delete current[locale];
  }

  return Object.keys(current).length > 0 ? current : null;
}

/** A model for editing one of `locales` of a translatable field at a time. */
export function useLocaleTextModel(
  field: {
    get: () => Translatable | null | undefined;
    set: (value: Translatable | null) => void;
  },
  locale: Ref<string>,
  locales: () => readonly string[],
): WritableComputedRef<string> {
  return computed({
    get: () => localeText(field.get(), locale.value),
    set: (text: string) => {
      // Typing what it already shows changes nothing, so an untranslated text
      // stays one until a locale actually differs.
      if (text === localeText(field.get(), locale.value)) {
        return;
      }
      field.set(withLocaleText(field.get(), locale.value, text, locales()));
    },
  });
}
