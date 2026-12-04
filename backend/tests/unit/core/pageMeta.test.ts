import { describe, expect, it } from 'vitest';
import { pageShellContext, type PageMeta } from '#core/seo/pageMeta';

const meta = (data: Partial<PageMeta> = {}): PageMeta => ({
  title: 'Sommerlager',
  description: 'Berlin',
  url: 'https://example.org/events/1',
  locale: 'de_DE',
  ...data,
});

describe('pageShellContext', () => {
  it('passes the page through with the deployment name', () => {
    expect(pageShellContext(meta(), 'Inscriva')).toEqual({
      appName: 'Inscriva',
      title: 'Sommerlager',
      description: 'Berlin',
      url: 'https://example.org/events/1',
      locale: 'de_DE',
      image: undefined,
      robots: undefined,
    });
  });

  it('falls back to the app name when the page has no title', () => {
    expect(pageShellContext(meta({ title: '  ' }), 'Inscriva').title).toBe(
      'Inscriva',
    );
  });

  it('collapses whitespace in user content', () => {
    const context = pageShellContext(
      meta({ title: '  Sommer\n\nlager ', description: 'Berlin\n\t·  Ost' }),
      'Inscriva',
    );

    expect(context.title).toBe('Sommer lager');
    expect(context.description).toBe('Berlin · Ost');
  });

  it('truncates a title and a description to what a card shows', () => {
    const context = pageShellContext(
      meta({ title: 'T'.repeat(100), description: 'D'.repeat(300) }),
      'Inscriva',
    );

    expect(context.title).toHaveLength(70);
    expect(context.title.endsWith('…')).toBe(true);
    expect(context.description).toHaveLength(200);
    expect(context.description?.endsWith('…')).toBe(true);
  });

  // The template leaves a tag out for an absent value; an empty one would
  // write `content=""` instead.
  it.each(['description', 'url', 'locale', 'image', 'robots'] as const)(
    'treats an empty %s as absent',
    (field) => {
      expect(
        pageShellContext(meta({ [field]: '' }), 'Inscriva')[field],
      ).toBeUndefined();
    },
  );
});
