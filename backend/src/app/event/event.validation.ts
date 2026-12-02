import { z, type ZodType } from 'zod';
import {
  CurrencySchema,
  perGroupValue,
  translatable,
} from '#core/validation/helper';
import type { Event } from '#generated/prisma/client.js';
import {
  DEFAULT_LOCALE_KEY,
  EVENT_PRESET_NAMES,
  type EventQuery,
  type EventOrganizationUpdateData,
  type FormJson,
} from '@camp-registration/common/entities';
import { naiveDateTimeToUtcCarrier } from '@camp-registration/common/utils';
import { localesForCountries } from '@camp-registration/common/locales';

// A form is read through SurveyJS, which copes with any JSON object.
const FormJsonSchema = z.record(
  z.string(),
  z.unknown(),
) satisfies ZodType<FormJson>;

// `z.iso.datetime()` accepts a `Z` suffix regardless of `local`/`offset`, so a
// real instant must be rejected explicitly — startAt/endAt are the organizer's
// local wall-clock digits, never a UTC instant.
const naiveDateTime = z.iso
  .datetime({ local: true, offset: false, precision: 0 })
  .refine((val) => !val.endsWith('Z'), 'Must not carry a timezone offset')
  .transform(naiveDateTimeToUtcCarrier);

const timezone = z
  .string()
  .refine(
    (val) => Intl.supportedValuesOf('timeZone').includes(val),
    'Must be a valid IANA timezone identifier',
  );

const show = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
});

const index = z.object({
  query: z
    .object({
      // Filter
      name: z.string(),
      startAt: z.iso.datetime(),
      endAt: z.iso.datetime(),
      age: z.coerce.number(),
      // `?country=de,fr`. A repeated parameter is accepted too, but comma form
      // is the documented one: Express 5's default query parser does not decode
      // the `country[]=` shape an array serializer would produce.
      country: z
        .union([z.string(), z.array(z.string())])
        .transform((value) =>
          (Array.isArray(value) ? value : value.split(',')).map((code) =>
            code.trim().toLowerCase(),
          ),
        )
        .pipe(z.array(z.string().length(2)).nonempty()),
      listed: z.stringbool(),
      status: z.enum(['open', 'upcoming', 'closed']),
      view: z.enum(['all', 'assigned']),
      // Options
      cursor: z.ulid(),
      limit: z.coerce.number().int().positive().max(100),
      sortBy: z.enum([
        'startAt',
        'endAt',
        'minAge',
        'maxAge',
        'listed',
        'createdAt',
      ]),
      sortType: z.enum(['asc', 'desc']),
    })
    .partial() satisfies ZodType<EventQuery>,
});

function validateRecordKeys(
  record: Record<string, unknown>,
  allowedKeys: readonly string[],
) {
  const recordKeys = Object.keys(record);

  if (recordKeys.length !== allowedKeys.length) {
    return false;
  }

  return recordKeys.every((key) => allowedKeys.includes(key));
}

// Untranslated text covers every locale left without its own.
function validateTextKeys(
  record: Record<string, unknown>,
  locales: readonly string[],
) {
  if (!(DEFAULT_LOCALE_KEY in record)) {
    return validateRecordKeys(record, locales);
  }

  return Object.keys(record).every(
    (key) => key === DEFAULT_LOCALE_KEY || locales.includes(key),
  );
}

// Text is keyed by the languages the event's countries write in (`en`, `cs`);
// per-group values by the groups, the countries themselves (`gb`, `cz`).
const LOCALE_KEYED = ['name', 'location'] as const;
const GROUP_KEYED = [
  'organizer',
  'contactEmail',
  'maxParticipants',
  'price',
] as const;

type KeyedField = (typeof LOCALE_KEYED)[number] | (typeof GROUP_KEYED)[number];

/**
 * Reports every keyed field whose record doesn't hold the keys the event's
 * countries call for. A plain per-group value applies everywhere and passes.
 */
function checkRecordKeys(
  ctx: z.RefinementCtx,
  val: Partial<Record<KeyedField, unknown>>,
  countries: readonly string[],
) {
  const locales = localesForCountries(countries);
  const fields = [
    ...LOCALE_KEYED.map(
      (key) =>
        [
          key,
          (record: Record<string, unknown>) =>
            validateTextKeys(record, locales),
        ] as const,
    ),
    ...GROUP_KEYED.map(
      (key) =>
        [
          key,
          (record: Record<string, unknown>) =>
            validateRecordKeys(record, countries),
        ] as const,
    ),
  ];

  for (const [key, isValid] of fields) {
    const value = val[key];
    if (
      value &&
      typeof value === 'object' &&
      !isValid(value as Record<string, unknown>)
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Missing or invalid key(s)',
        path: [key],
        input: value,
      });
    }
  }
}

const updateOrganization = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
  body: z.object({
    organizationId: z.ulid(),
  }) satisfies ZodType<EventOrganizationUpdateData>,
});

// An opening date needs a later closing date, or registration never closes.
function checkRegistrationWindow(
  ctx: z.RefinementCtx,
  opensAt: Date | null | undefined,
  closesAt: Date | null | undefined,
) {
  if (!opensAt || (closesAt && opensAt < closesAt)) {
    return;
  }

  ctx.addIssue({
    code: 'custom',
    message: closesAt
      ? 'Closing date must be after opening date'
      : 'Closing date is required once an opening date is set',
    path: ['registrationClosesAt'],
    input: closesAt,
  });
}

const store = z.object({
  body: z
    .object({
      organizationId: z.ulid(),
      listed: z.boolean().optional(),
      registrationOpensAt: z.iso
        .datetime()
        .transform((val) => new Date(val))
        .nullable()
        .optional(),
      registrationClosesAt: z.iso
        .datetime()
        .transform((val) => new Date(val))
        .nullable()
        .optional(),
      countries: z.array(z.string().length(2)).min(1),
      name: translatable(z.string()),
      organizer: perGroupValue(z.string()),
      contactEmail: perGroupValue(z.email()),
      maxParticipants: perGroupValue(z.number().int().nonnegative()),
      confirmationMode: z.enum(['AUTOMATIC', 'MANUAL']).optional(),
      startAt: naiveDateTime,
      endAt: naiveDateTime,
      timezone,
      minAge: z.number().int().nonnegative(),
      maxAge: z.number().int().max(99),
      location: translatable(z.string()),
      // Minor units.
      price: perGroupValue(z.number().int().nonnegative()),
      currency: CurrencySchema.optional(),
      form: FormJsonSchema.optional(),
      themes: z.record(z.string(), z.unknown()).optional(),
      preset: z.enum(EVENT_PRESET_NAMES).nullable().optional(),
      referenceEventId: z.ulid().optional(),
    })
    .superRefine((val, ctx) => {
      if (val.preset === null && val.referenceEventId == null) {
        const key = 'preset';
        ctx.addIssue({
          code: 'custom',
          message: 'Preset must not be null',
          path: [key],
          input: val[key],
        });
      }

      checkRecordKeys(ctx, val, val.countries);

      const compareKeys = [
        ['minAge', 'maxAge'],
        ['startAt', 'endAt'],
      ] as const;

      for (const [keyMin, keyMax] of compareKeys) {
        const minVal = val[keyMin];
        const maxVal = val[keyMax];

        if (minVal > maxVal) {
          ctx.addIssue({
            code: 'custom',
            message: 'Min value must be smaller than or equal to max value',
            path: [keyMin],
            input: val[keyMin],
          });
        }
      }

      checkRegistrationWindow(
        ctx,
        val.registrationOpensAt,
        val.registrationClosesAt,
      );
    }),
});

const update = (event: Event) =>
  z.object({
    params: z.object({
      eventId: z.ulid(),
    }),
    body: z
      .object({
        listed: z.boolean(),
        registrationOpensAt: z.iso
          .datetime()
          .transform((val) => new Date(val))
          .nullable()
          .optional(),
        registrationClosesAt: z.iso
          .datetime()
          .transform((val) => new Date(val))
          .nullable()
          .optional(),
        name: translatable(z.string()),
        organizer: perGroupValue(z.string()),
        contactEmail: perGroupValue(z.email()),
        maxParticipants: perGroupValue(z.number().int().nonnegative()),
        confirmationMode: z.enum(['AUTOMATIC', 'MANUAL']),
        startAt: naiveDateTime,
        endAt: naiveDateTime,
        timezone,
        minAge: z.number().int().nonnegative(),
        maxAge: z.number().int().max(99),
        location: translatable(z.string()),
        price: perGroupValue(z.number().int().nonnegative()),
        currency: CurrencySchema,
        form: FormJsonSchema,
        themes: z.record(z.string(), z.unknown()),
        archived: z.boolean(),
      })
      .partial()
      .superRefine((val, ctx) => {
        // Only what the request sends — stored values aren't re-checked, so an
        // unrelated update can't be rejected over translations the event
        // already had.
        checkRecordKeys(ctx, val, event.countries);

        const compareKeys = [
          ['minAge', 'maxAge'],
          ['startAt', 'endAt'],
        ] as const;

        for (const [keyMin, keyMax] of compareKeys) {
          const minVal = val[keyMin] ?? event[keyMin];
          const maxVal = val[keyMax] ?? event[keyMax];

          if (minVal > maxVal) {
            ctx.addIssue({
              code: 'custom',
              message: 'Min value must be smaller than or equal to max value',
              path: [keyMin],
              input: val[keyMin],
            });
          }
        }

        // Skipped when neither date is sent, so an unrelated update isn't
        // rejected over dates the event already had.
        if (
          val.registrationOpensAt !== undefined ||
          val.registrationClosesAt !== undefined
        ) {
          checkRegistrationWindow(
            ctx,
            val.registrationOpensAt === undefined
              ? event.registrationOpensAt
              : val.registrationOpensAt,
            val.registrationClosesAt === undefined
              ? event.registrationClosesAt
              : val.registrationClosesAt,
          );
        }
      }),
  });

const destroy = z.object({
  params: z.object({
    eventId: z.ulid(),
  }),
});

export default {
  show,
  index,
  store,
  update,
  updateOrganization,
  destroy,
};
