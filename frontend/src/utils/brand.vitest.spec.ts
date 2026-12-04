import { describe, expect, it } from 'vitest';
import { generatePaletteFromHex } from '@anoyomoose/q2-fresh-paint-md3e/palette';
import {
  BRAND_PRIMARY_COLOR,
  BRAND_SOURCE_COLOR,
} from '@inscriva/common/brand';

describe('brand colors', () => {
  // Emails cannot read the theme, so they use BRAND_PRIMARY_COLOR. It must be
  // what the theme plugin derives from the seed — with the options passed to
  // md3eTheme() in quasar.config.ts.
  it('BRAND_PRIMARY_COLOR is the theme primary derived from the seed', () => {
    const palette = generatePaletteFromHex(BRAND_SOURCE_COLOR, {
      scheme: 'tonalSpot',
      contrastLevel: 0,
    });

    expect(palette.light.primary).toBe(BRAND_PRIMARY_COLOR);
  });
});
