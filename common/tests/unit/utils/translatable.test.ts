import { describe, expect, it } from 'vitest';
import {
  mapPerGroup,
  eventGroup,
  eventGroupFields,
  forGroup,
  sumGroupValues,
} from '../../../src/utils/perGroup.js';
import { translate } from '../../../src/utils/translatable.js';
import { localeForCountry, localesForCountries } from '../../../src/locales.js';

describe('translate', () => {
  it('should prefer the exact locale, then its language', () => {
    expect(translate({ 'de-AT': 'Servus', de: 'Hallo' }, 'de-AT')).toBe(
      'Servus',
    );
    expect(translate({ de: 'Hallo', en: 'Hello' }, 'de-AT')).toBe('Hallo');
  });

  it('should fall back to the fallback locale, then to any value', () => {
    expect(translate({ fr: 'Salut', en: 'Hello' }, 'pl')).toBe('Hello');
    expect(translate({ fr: 'Salut' }, 'pl')).toBe('Salut');
  });

  it('should resolve country keys for the language they write in', () => {
    const name = { gb: 'Summer Camp', de: 'Sommerlager' };

    expect(translate(name, 'en-US')).toBe('Summer Camp');
    expect(translate({ de: 'Sommerlager', gb: 'Summer Camp' }, 'en')).toBe(
      'Summer Camp',
    );
    expect(translate(name, 'de-DE')).toBe('Sommerlager');
  });

  it("should prefer the reader's own country", () => {
    const name = { gb: 'Summer Camp', us: 'Summer Kamp' };

    expect(translate(name, 'en-US')).toBe('Summer Kamp');
    expect(translate(name, 'en-GB')).toBe('Summer Camp');
  });

  it('should map a country code to its language', () => {
    expect(translate({ de: 'Sommerlager', cs: 'Letni tabor' }, 'cz')).toBe(
      'Letni tabor',
    );
  });

  it('should skip empty entries', () => {
    expect(translate({ de: '', en: 'Hello' }, 'de')).toBe('Hello');
    expect(translate({ en: '', fr: 'Salut' }, 'de')).toBe('Salut');
  });

  it('should read the untranslated text for a locale without its own', () => {
    expect(translate({ default: 'Sommercamp' }, 'pl')).toBe('Sommercamp');
    expect(translate({ default: 'Camp', de: 'Lager' }, 'de')).toBe('Lager');
  });

  it('should prefer the untranslated text over the fallback locale', () => {
    expect(translate({ en: 'Hello', default: 'Servus' }, 'pl')).toBe('Servus');
    expect(translate({ en: 'Hello', default: '' }, 'pl')).toBe('Hello');
  });

  it('should resolve nothing for no value', () => {
    expect(translate(null, 'de')).toBeUndefined();
  });
});

describe('forGroup', () => {
  it("should return the country's value", () => {
    expect(forGroup({ de: 10, fr: 5 }, 'fr')).toBe(5);
    expect(forGroup({ de: 10, fr: 5 }, 'FR')).toBe(5);
  });

  it("should not guess another country's value", () => {
    expect(forGroup({ de: 10, fr: 5 }, 'pl')).toBeUndefined();
    expect(forGroup({ de: 10, fr: 5 }, null)).toBeUndefined();
  });

  it('should resolve a value that is the same in every country', () => {
    expect(forGroup(12, 'de')).toBe(12);
    expect(forGroup({ de: 10, fr: 10 }, null)).toBe(10);
  });
});

describe('eventGroup', () => {
  it('should prefer the selected country', () => {
    expect(eventGroup({ countries: ['de', 'fr'] }, 'FR')).toBe('fr');
  });

  it("should fall back to the event's only country", () => {
    expect(eventGroup({ countries: ['gb'] }, null)).toBe('gb');
    expect(eventGroup({ countries: ['de', 'fr'] }, undefined)).toBeNull();
  });

  it("should ignore a selection the event doesn't run in", () => {
    expect(eventGroup({ countries: ['de'] }, 'at')).toBe('de');
    expect(eventGroup({ countries: ['de', 'fr'] }, 'at')).toBeNull();
  });
});

describe('country locales', () => {
  it('should map countries to the language they write in', () => {
    expect(localeForCountry('gb')).toBe('en');
    expect(localeForCountry('CZ')).toBe('cs');
    expect(localeForCountry('xx')).toBe('en');
  });

  it('should list the locales of several countries once, in app order', () => {
    expect(localesForCountries(['us', 'cz', 'gb', 'de'])).toEqual([
      'en',
      'de',
      'cs',
    ]);
  });
});

describe('sumGroupValues', () => {
  it('should count countries with the same value each', () => {
    expect(sumGroupValues({ de: 10, fr: 10 })).toBe(20);
    expect(sumGroupValues(12)).toBe(12);
  });
});

describe('eventGroupFields', () => {
  const event = {
    organizer: { de: 'Verein', fr: 'Association' },
    contactEmail: { de: 'de@test', fr: 'fr@test' },
    maxParticipants: { de: 10, fr: 10 },
    freePlaces: { de: 3, fr: 0 },
  };

  it('should resolve every field for the country', () => {
    expect(eventGroupFields(event, 'fr')).toEqual({
      organizer: 'Association',
      contactEmail: 'fr@test',
      maxParticipants: 10,
      freePlaces: 0,
    });
  });

  it('should cover every country without one, but never guess free places', () => {
    expect(eventGroupFields(event, null)).toEqual({
      organizer: 'Verein / Association',
      contactEmail: 'de@test, fr@test',
      maxParticipants: 20,
      freePlaces: null,
    });
  });

  it('should treat a country the event has no value for like no country', () => {
    expect(eventGroupFields(event, 'pl')).toMatchObject({
      organizer: 'Verein / Association',
      freePlaces: null,
    });
  });
});

describe('mapPerGroup', () => {
  it('maps the one value', () => {
    expect(mapPerGroup(150, (value) => value * 100)).toBe(15000);
  });

  it('maps each group’s value', () => {
    expect(mapPerGroup({ de: 150, pl: 120 }, (value) => value * 100)).toEqual({
      de: 15000,
      pl: 12000,
    });
  });
});
