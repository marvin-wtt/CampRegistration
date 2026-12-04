import { beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '#core/i18n/i18n.client';
import { buildHomePageMeta } from '#app/seo/home.meta';
import config from '#config/index';

describe('buildHomePageMeta', () => {
  beforeAll(async () => {
    await initI18n();
  });

  // The five the backend registers in `src/i18n/index.ts`. Spelled out rather
  // than derived, so adding a locale without translating the page fails here.
  const locales = ['en', 'de', 'fr', 'cs', 'pl'] as const;

  it.each(locales)(
    'renders a translated title and description in %s',
    (locale) => {
      const meta = buildHomePageMeta(locale);

      expect(meta.title.endsWith(` | ${config.appName}`)).toBe(true);
      expect(meta.title.length).toBeGreaterThan(` | ${config.appName}`.length);
      expect(meta.description).toContain(config.appName);
      // A key that fails to resolve renders as its raw key — catch that rather
      // than trust it silently.
      expect(meta.title).not.toMatch(/^title \|/);
      expect(meta.description).not.toMatch(/^description$|\{\{/);
    },
  );

  it('names the site after the configured app name', () => {
    expect(buildHomePageMeta('en').siteName).toBe(config.appName);
  });

  it('uses a regional locale in Open Graph form', () => {
    expect(buildHomePageMeta('de-DE').locale).toBe('de_DE');
    expect(buildHomePageMeta('de').locale).toBe('de');
  });

  it('is indexable and canonical at the root', () => {
    const meta = buildHomePageMeta('en');

    expect(meta.robots).toBeUndefined();
    expect(meta.url).toMatch(/\/$/);
  });
});
