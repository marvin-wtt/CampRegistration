import { describe, expect, it } from 'vitest';
import { SurveyModel } from 'survey-core';
import { extractPaymentAmounts } from '@camp-registration/common/form';
import { computeAmountDue } from '@camp-registration/common/utils';
import { EVENT_PRESET_NAMES } from '@camp-registration/common/entities';
import {
  EVENT_PRESETS,
  defaultMessageTemplatesForCountries,
  defaultSettingsForPreset,
  getEventPreset,
  presetSeed,
} from '#app/event/presets/index';
import tableTemplateValidation from '#app/tableTemplate/table-template.validation';

const PRESETS = EVENT_PRESET_NAMES;
const TRANSLATED_KEYS = ['en', 'de', 'fr', 'pl', 'cs', 'es', 'default'];

/** Every locale key used anywhere in a preset's JSON. */
function localeKeys(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    value.forEach((entry) => localeKeys(entry, found));
    return found;
  }

  if (typeof value === 'object' && value !== null) {
    for (const [key, entry] of Object.entries(value)) {
      if (TRANSLATED_KEYS.includes(key)) {
        found.add(key);
      }
      localeKeys(entry, found);
    }
  }

  return found;
}

/** The first element carrying the given `name`, at any depth. */
function findElement(
  value: unknown,
  name: string,
): Record<string, unknown> | undefined {
  if (Array.isArray(value)) {
    for (const entry of value) {
      const match = findElement(entry, name);
      if (match) {
        return match;
      }
    }
    return undefined;
  }

  if (typeof value === 'object' && value !== null) {
    const record = value as Record<string, unknown>;
    if (record.name === name) {
      return record;
    }
    for (const entry of Object.values(record)) {
      const match = findElement(entry, name);
      if (match) {
        return match;
      }
    }
  }

  return undefined;
}

describe('getEventPreset', () => {
  it('returns the preset untouched when no locales are requested', () => {
    expect(getEventPreset('camp')).toEqual(EVENT_PRESETS.camp);
    expect(getEventPreset('camp', [])).toEqual(EVENT_PRESETS.camp);
  });

  it('defaults to the camp preset', () => {
    expect(getEventPreset(null)).toEqual(EVENT_PRESETS.camp);
    expect(getEventPreset(undefined)).toEqual(EVENT_PRESETS.camp);
  });

  describe('form', () => {
    it.each(PRESETS)('keeps only the requested locale (%s)', (preset) => {
      const { form } = getEventPreset(preset, ['de']);

      expect(localeKeys(form)).toEqual(new Set(['de', 'default']));
    });

    it.each(PRESETS)('keeps every requested locale (%s)', (preset) => {
      const { form } = getEventPreset(preset, ['de', 'fr']);

      expect(localeKeys(form)).toEqual(new Set(['de', 'fr', 'default']));
    });

    it('keeps the text of the requested locale and the default', () => {
      const source = findElement(EVENT_PRESETS.camp.form, 'i_age')
        ?.title as Record<string, string>;
      const age = findElement(getEventPreset('camp', ['cs']).form, 'i_age');

      expect(age?.title).toEqual({ cs: source.cs, default: source.default });
    });

    it('falls back to the default text for a locale the preset has no translations for', () => {
      const { form } = getEventPreset('camp', ['es']);

      // `default` is the only survivor, so SurveyJS serialises it as a plain
      // string. Dropping it as well would leave the question without any text
      // at all.
      const source = findElement(EVENT_PRESETS.camp.form, 'i_age')
        ?.title as Record<string, string>;

      expect(localeKeys(form)).toEqual(new Set());
      expect(findElement(form, 'i_age')?.title).toBe(source.default);
    });
  });

  describe('amount due', () => {
    // Minor units; the form's `{event.price}` is in major units.
    const event = { price: 12000, currency: 'EUR' };

    // Loaded the way the server reads a submission: the data as submitted,
    // computed questions recalculated from it.
    function amountDue(preset: (typeof PRESETS)[number], role: string) {
      const survey = new SurveyModel(EVENT_PRESETS[preset].form);
      survey.setVariable('event.price', 120);
      survey.setData({ role });

      return computeAmountDue(event, extractPaymentAmounts(survey), null);
    }

    it.each(PRESETS)('charges participants the event price (%s)', (preset) => {
      expect(amountDue(preset, 'participant')).toBe(12000);
    });

    it.each(PRESETS)('waives the price for every other role (%s)', (preset) => {
      expect(amountDue(preset, 'counselor')).toBe(0);
      expect(amountDue(preset, 'helper')).toBe(0);
    });
  });

  describe('table templates', () => {
    it.each(PRESETS)('keeps only the requested locales (%s)', (preset) => {
      const { tableTemplates } = getEventPreset(preset, ['de', 'pl']);

      expect(localeKeys(tableTemplates)).toEqual(new Set(['de', 'pl']));
    });

    it('filters titles and column labels alike', () => {
      const [source] = EVENT_PRESETS.camp.tableTemplates as {
        title: Record<string, string>;
        columns: { label: Record<string, string> }[];
      }[];
      const [template] = getEventPreset('camp', ['de']).tableTemplates;

      expect(template?.title).toEqual({ de: source?.title.de });
      expect(template?.columns).toEqual(
        source?.columns.map((column) =>
          expect.objectContaining({ label: { de: column.label.de } }),
        ),
      );
    });

    it('keeps every translation when none of the requested locales are present', () => {
      const [template] = getEventPreset('camp', ['es']).tableTemplates;

      expect(template?.title).toEqual(
        EVENT_PRESETS.camp.tableTemplates[0]?.title,
      );
    });

    // Presets are typed loosely; the API's own schema catches a misspelt
    // phase or status.
    it.each(PRESETS)('passes template validation (%s)', (preset) => {
      for (const template of EVENT_PRESETS[preset].tableTemplates) {
        const { id: _id, ...body } = template;

        expect(() =>
          tableTemplateValidation.store.shape.body.parse(body),
        ).not.toThrow();
      }
    });

    it.each(PRESETS)(
      'opens an accepted-only template while the event runs (%s)',
      (preset) => {
        const running = [...EVENT_PRESETS[preset].tableTemplates]
          .filter((template) => {
            const phases = template.phases as string[] | undefined;
            return !phases?.length || phases.includes('running');
          })
          .sort((a, b) => (a.order as number) - (b.order as number));

        expect(running[0]?.filterStatus).toEqual(['ACCEPTED']);
      },
    );
  });
});

describe('defaultMessageTemplatesForCountries', () => {
  const TRIGGERS = Object.keys(EVENT_PRESETS.general.messageTemplates);

  it.each(PRESETS)('creates every trigger for every country (%s)', (preset) => {
    const templates = defaultMessageTemplatesForCountries(['de', 'fr'], preset);

    expect(templates).toHaveLength(TRIGGERS.length * 2);
    for (const template of templates) {
      expect(template.subject).toEqual(expect.any(String));
      expect(template.body).toEqual(expect.any(String));
    }
  });

  it.each(PRESETS)('uses the templates of the preset (%s)', (preset) => {
    const [template] = defaultMessageTemplatesForCountries(['gb'], preset);
    const { subject, body } =
      EVENT_PRESETS[preset].messageTemplates.registration_submitted;

    expect(template).toEqual({
      trigger: 'registration_submitted',
      group: 'gb',
      subject: subject.en,
      body: body.en,
    });
  });

  it('defaults to the camp preset', () => {
    expect(defaultMessageTemplatesForCountries(['de'])).toEqual(
      defaultMessageTemplatesForCountries(['de'], 'camp'),
    );
  });
});

describe('defaultSettingsForPreset', () => {
  it('turns each setting into a key and its data', () => {
    const navigation = { hiddenItems: ['room_planner' as const] };

    expect(
      defaultSettingsForPreset({
        ...EVENT_PRESETS.camp,
        settings: { navigation },
      }),
    ).toEqual([{ key: 'navigation', data: navigation }]);
  });

  it('has none without settings', () => {
    expect(
      defaultSettingsForPreset({ ...EVENT_PRESETS.camp, settings: undefined }),
    ).toEqual([]);
  });

  it('survives locale filtering', () => {
    expect(getEventPreset('seminar', ['de']).settings).toEqual(
      EVENT_PRESETS.seminar.settings,
    );
  });
});

describe('presetSeed', () => {
  // `cz` writes in `cs`: the seed must go through the country's language.
  it.each(PRESETS)(
    'writes in the languages of the countries (%s)',
    (preset) => {
      const seed = presetSeed(preset, ['cz', 'gb']);

      expect(localeKeys(seed.form)).toEqual(new Set(['cs', 'en', 'default']));
      expect(localeKeys(seed.tableTemplates)).toEqual(new Set(['cs', 'en']));
    },
  );

  it('creates the messages per country', () => {
    const seed = presetSeed('camp', ['cz', 'gb']);

    expect(new Set(seed.messageTemplates.map(({ group }) => group))).toEqual(
      new Set(['cz', 'gb']),
    );
  });

  it('defaults to the camp preset', () => {
    expect(presetSeed(null, ['de'])).toEqual(presetSeed('camp', ['de']));
  });
});
