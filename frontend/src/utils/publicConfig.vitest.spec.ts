import { afterEach, describe, expect, it } from 'vitest';
import { publicConfig } from '@/utils/publicConfig';

const setMeta = (content: string) => {
  const meta = document.createElement('meta');
  meta.name = 'app-config';
  meta.content = content;
  document.head.appendChild(meta);
};

afterEach(() => {
  document.head
    .querySelectorAll('meta[name="app-config"]')
    .forEach((meta) => meta.remove());
});

describe('publicConfig', () => {
  it('reads the settings the server wrote into the shell', () => {
    setMeta('{"surveyJsLicenseKey":"abc"}');

    expect(publicConfig()).toEqual({ surveyJsLicenseKey: 'abc' });
  });

  it.each([
    ['no tag', undefined],
    ['an unrendered placeholder', '{{config}}'],
    ['a non-object', '"abc"'],
    ['null', 'null'],
  ])('yields no settings for %s', (_case, content) => {
    if (content !== undefined) {
      setMeta(content);
    }

    expect(publicConfig()).toEqual({});
  });
});
