import { DEFAULT_LOCALE_KEY } from '@camp-registration/common/entities';
import {
  APP_LOCALES,
  COUNTRY_LOCALES,
} from '@camp-registration/common/locales';
import {
  SUPPORTED_CURRENCIES,
  untranslated,
} from '@camp-registration/common/utils';
import { z, type ZodType } from 'zod';

export const PasswordSchema = z.string().min(8).max(72);

// eslint-disable-next-line security/detect-unsafe-regex
export const LocaleSchema = z.string().regex(/^[a-z]{2}(?:[_-][A-Z]{2})?$/);

export const DateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => {
    const [yearString, monthString, dayString] = value.split('-');
    const year = Number(yearString);
    const month = Number(monthString);
    const day = Number(dayString);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'Date must be a valid calendar date');

export const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/);

const TRANSLATABLE_KEYS: ReadonlySet<string> = new Set([
  DEFAULT_LOCALE_KEY,
  ...APP_LOCALES,
  ...Object.keys(COUNTRY_LOCALES),
]);

/**
 * A `Translatable`: per locale, or per country for texts an event's groups
 * write, with `default` for untranslated text. A bare value is still taken,
 * as untranslated text, so older clients keep working.
 */
export const translatable = <T extends ZodType>(valueSchema: T) => {
  return z.union([
    z
      .record(z.string(), valueSchema)
      // Keys are matched case-insensitively when read, so stored ones may
      // differ in case.
      .transform((record) =>
        Object.fromEntries(
          Object.entries(record).map(([key, value]) => [
            key.toLowerCase(),
            value,
          ]),
        ),
      )
      .refine(
        (record) =>
          Object.keys(record).every((key) => TRANSLATABLE_KEYS.has(key)),
        { message: 'Unknown locale' },
      ),
    valueSchema.transform((value) => untranslated(value)),
  ]);
};

/** A `PerGroup` value: one for every group, or one per country code. */
export const perGroupValue = <T extends ZodType>(valueSchema: T) => {
  return z.union([z.record(z.string(), valueSchema), valueSchema]);
};

/** An ISO 4217 currency code the runtime knows, e.g. `EUR`. */
// Two-decimal currencies only: the amount inputs and the price validation
// assume cents.
export const CurrencySchema = z.enum(SUPPORTED_CURRENCIES);
