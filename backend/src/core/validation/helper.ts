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

// Email columns are VARCHAR(255).
export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email());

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

// A bare text, as older clients send it, is untranslated text. Keys are
// matched case-insensitively when read, so they are stored in lower case.
function toTextRecord(value: unknown): unknown {
  const record = typeof value === 'string' ? untranslated(value) : value;
  if (typeof record !== 'object' || record === null || Array.isArray(record)) {
    return record;
  }

  return Object.fromEntries(
    Object.entries(record).map(([key, text]) => [key.toLowerCase(), text]),
  );
}

// Text, and either untranslated text alone or translations alone: a `default`
// next to translations would be text no locale field shows.
const textRecord = <T extends ZodType<string>>(valueSchema: T) =>
  z.record(z.string(), valueSchema).superRefine((record, ctx) => {
    const keys = Object.keys(record);
    const issue = (message: string) => {
      ctx.addIssue({ code: 'custom', message });
    };

    if (keys.length === 0) {
      issue('Text is required');
    } else if (Object.values(record).some((text) => !text.trim())) {
      issue('Text must not be empty');
    } else if (keys.some((key) => !TRANSLATABLE_KEYS.has(key))) {
      issue('Unknown locale');
    } else if (keys.length > 1 && keys.includes(DEFAULT_LOCALE_KEY)) {
      issue('Untranslated text cannot be combined with translations');
    }
  });

/**
 * A `Translatable`: per locale, or per country for texts an event's groups
 * write, or `{ default }` for untranslated text. Every entry holds text.
 */
export const translatable = <T extends ZodType<string>>(valueSchema: T) =>
  z.preprocess(toTextRecord, textRecord(valueSchema));

/** A `Translatable`, or null for none. */
export const nullableTranslatable = <T extends ZodType<string>>(
  valueSchema: T,
) => translatable(valueSchema).nullable();

/** A `PerGroup` value: one for every group, or one per country code. */
export const perGroupValue = <T extends ZodType>(valueSchema: T) => {
  return z.union([z.record(z.string(), valueSchema), valueSchema]);
};

/** An ISO 4217 currency code the runtime knows, e.g. `EUR`. */
// Two-decimal currencies only: the amount inputs and the price validation
// assume cents.
export const CurrencySchema = z.enum(SUPPORTED_CURRENCIES);
