import { afterEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from 'vue-i18n';
import { appName, i18nLiteral } from '@/utils/appName';
import { DEFAULT_APP_NAME } from '@inscriva/common/brand';

// The global setup mocks vue-i18n; `i18nLiteral` is about the real compiler.
vi.unmock('vue-i18n');

const setMeta = (content: string) => {
  const meta = document.createElement('meta');
  meta.name = 'application-name';
  meta.content = content;
  document.head.appendChild(meta);
};

afterEach(() => {
  document.head
    .querySelectorAll('meta[name="application-name"]')
    .forEach((meta) => meta.remove());
});

describe('appName', () => {
  it('reads the name the server wrote into the shell', () => {
    setMeta('Sommerlager Online');

    expect(appName()).toBe('Sommerlager Online');
  });

  it('falls back when the shell names nothing (dev server)', () => {
    expect(appName()).toBe(DEFAULT_APP_NAME);
  });

  it('falls back on an unrendered template placeholder', () => {
    setMeta('{{appName}}');

    expect(appName()).toBe(DEFAULT_APP_NAME);
  });

  it('falls back on a blank name', () => {
    setMeta('   ');

    expect(appName()).toBe(DEFAULT_APP_NAME);
  });
});

describe('i18nLiteral', () => {
  const render = (name: string) => {
    const i18n = createI18n({
      legacy: false,
      locale: 'en-US',
      missingWarn: false,
      fallbackWarn: false,
      messages: { 'en-US': { tagline: '@:app_name runs here' } },
    });
    i18n.global.mergeLocaleMessage('en-US', { app_name: i18nLiteral(name) });

    return {
      direct: i18n.global.t('app_name'),
      linked: i18n.global.t('tagline'),
    };
  };

  it.each([
    'Inscriva',
    'Camps | Seminars',
    'Lager {2026}',
    'events@home',
    '@:other',
    '100% Camps',
    'Camps $ Co',
    "Max's Camps",
  ])('renders %s literally, directly and through a link', (name) => {
    expect(render(name)).toEqual({
      direct: name,
      linked: `${name} runs here`,
    });
  });
});
