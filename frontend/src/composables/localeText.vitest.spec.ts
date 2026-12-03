import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import type { Translatable } from '@camp-registration/common/entities';
import { localeText, useLocaleTextModel, withLocaleText } from './localeText';

describe('localeText', () => {
  it('reads one locale', () => {
    expect(localeText({ en: 'Hi', de: 'Hallo' }, 'de')).toBe('Hallo');
  });

  it('reads the untranslated text for a locale without its own', () => {
    expect(localeText({ default: 'Hi' }, 'de')).toBe('Hi');
    expect(localeText({ default: 'Hi', de: 'Hallo' }, 'de')).toBe('Hallo');
  });

  it('reads nothing as empty', () => {
    expect(localeText(null, 'en')).toBe('');
    expect(localeText(undefined, 'en')).toBe('');
    expect(localeText({ en: 'Hi' }, 'de')).toBe('');
  });
});

describe('withLocaleText', () => {
  const locales = ['en', 'de'];

  it('sets one locale and keeps the others', () => {
    expect(withLocaleText({ en: 'Hi' }, 'de', 'Hallo', locales)).toEqual({
      en: 'Hi',
      de: 'Hallo',
    });
  });

  it('removes a locale set to empty', () => {
    expect(
      withLocaleText({ en: 'Hi', de: 'Hallo' }, 'de', '', locales),
    ).toEqual({
      en: 'Hi',
    });
  });

  it('is null once no locale has text', () => {
    expect(withLocaleText({ en: 'Hi' }, 'en', '', locales)).toBeNull();
    expect(withLocaleText(null, 'en', '', locales)).toBeNull();
    expect(withLocaleText({ en: 'Hi' }, 'en', '  ', locales)).toBeNull();
  });

  it('spreads untranslated text over the locales before editing one', () => {
    expect(withLocaleText({ default: 'Hi' }, 'de', 'Hallo', locales)).toEqual({
      en: 'Hi',
      de: 'Hallo',
    });
  });

  it('clears one locale of untranslated text', () => {
    expect(withLocaleText({ default: 'Hi' }, 'de', '', locales)).toEqual({
      en: 'Hi',
    });
  });
});

describe('useLocaleTextModel', () => {
  it('edits the field one locale at a time', () => {
    const field = ref<Translatable | null>({ en: 'Hi' });
    const locale = ref('de');
    const model = useLocaleTextModel(
      {
        get: () => field.value,
        set: (value) => (field.value = value),
      },
      locale,
      () => ['en', 'de'],
    );

    model.value = 'Hallo';
    locale.value = 'en';

    expect(model.value).toBe('Hi');
    expect(field.value).toEqual({ en: 'Hi', de: 'Hallo' });
  });
});
