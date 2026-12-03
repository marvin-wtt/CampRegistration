import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  nullableTranslatable,
  perGroupValue,
  translatable,
} from '#core/validation/helper';

describe('translatable', () => {
  const schema = translatable(z.string());

  it('stores a bare text as untranslated text', () => {
    expect(schema.parse('Camp')).toEqual({ default: 'Camp' });
  });

  it('takes untranslated text alone', () => {
    expect(schema.parse({ default: 'Camp' })).toEqual({ default: 'Camp' });
  });

  it('takes locales and the countries writing them', () => {
    const value = { de: 'Lager', gb: 'Camp' };

    expect(schema.parse(value)).toEqual(value);
  });

  it('rejects untranslated text next to translations', () => {
    expect(schema.safeParse({ default: 'Camp', de: 'Lager' }).success).toBe(
      false,
    );
  });

  it('rejects an entry without text', () => {
    expect(schema.safeParse({ de: 'Lager', fr: '' }).success).toBe(false);
    expect(schema.safeParse({ default: ' ' }).success).toBe(false);
  });

  it('rejects a value without text', () => {
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ de: '' }).success).toBe(false);
    expect(schema.safeParse('').success).toBe(false);
  });

  it('rejects a key that is no locale', () => {
    expect(schema.safeParse({ xx: 'Camp' }).success).toBe(false);
  });
});

describe('nullableTranslatable', () => {
  const schema = nullableTranslatable(z.string());

  it('takes null for none', () => {
    expect(schema.parse(null)).toBeNull();
  });

  it('rejects a value without text instead of taking it as none', () => {
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ de: '', fr: '' }).success).toBe(false);
    expect(schema.safeParse('').success).toBe(false);
  });

  it('applies the same shape rule', () => {
    expect(schema.safeParse({ default: 'Camp', de: 'Lager' }).success).toBe(
      false,
    );
  });
});

describe('perGroupValue', () => {
  it('keeps a single value bare', () => {
    expect(perGroupValue(z.number()).parse(12)).toBe(12);
  });
});
