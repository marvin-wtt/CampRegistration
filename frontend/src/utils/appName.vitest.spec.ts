import { afterEach, describe, expect, it } from 'vitest';
import { appName, DEFAULT_APP_NAME } from '@/utils/appName';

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

  it('falls back on a blank name', () => {
    setMeta('   ');

    expect(appName()).toBe(DEFAULT_APP_NAME);
  });
});
