import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { perGroupValue, translatable } from '#core/validation/helper';

describe('translatable', () => {
  const schema = translatable(z.string());

  it('stores a bare text as untranslated text', () => {
    expect(schema.parse('Camp')).toEqual({ default: 'Camp' });
  });

  it('takes locales, the countries writing them and the default', () => {
    const value = { default: 'Camp', de: 'Lager', gb: 'Camp' };

    expect(schema.parse(value)).toEqual(value);
  });

  it('rejects a key that is neither', () => {
    expect(schema.safeParse({ xx: 'Camp' }).success).toBe(false);
  });
});

describe('perGroupValue', () => {
  it('keeps a single value bare', () => {
    expect(perGroupValue(z.number()).parse(12)).toBe(12);
  });
});
