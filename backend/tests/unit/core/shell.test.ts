import { describe, expect, it } from 'vitest';
import { injectAppName } from '#core/seo/shell';
import { escapeHtml } from '#core/seo/pageMeta';

/** The shell as Quasar emits it: minified, comments stripped, quotes dropped. */
const SHELL =
  '<!doctype html><html><head><title>Inscriva</title>' +
  '<meta charset=utf-8></head><body><div id=q-app></div></body></html>';

describe('injectAppName', () => {
  it('names the title and adds the application-name meta', () => {
    const html = injectAppName(SHELL, 'Sommerlager Online');

    expect(html).toContain('<title>Sommerlager Online</title>');
    expect(html).toContain(
      '<meta name="application-name" content="Sommerlager Online"></head>',
    );
    expect(html).toContain('<div id=q-app></div>');
  });

  it('escapes the name', () => {
    const html = injectAppName(SHELL, '<Camp> "A&B"');

    expect(html).toContain('<title>&lt;Camp&gt; &quot;A&amp;B&quot;</title>');
    expect(html).toContain('content="&lt;Camp&gt; &quot;A&amp;B&quot;"');
  });

  it.each([
    ['unquoted', '<meta name=application-name content=Old>'],
    ['quoted', '<meta name="application-name" content="Old">'],
    ['self-closing', '<meta name=application-name content=Old />'],
  ])('replaces a %s application-name the shell already has', (_, tag) => {
    const html = injectAppName(
      SHELL.replace('</head>', `${tag}</head>`),
      'New',
    );

    expect(html.match(/application-name/g)).toHaveLength(1);
    expect(html).not.toContain('Old');
  });

  it('leaves other meta tags alone', () => {
    const shell = SHELL.replace(
      '</head>',
      '<meta name=application-name-extra content=Keep></head>',
    );

    expect(injectAppName(shell, 'New')).toContain('application-name-extra');
  });

  it('returns a shell without a head unchanged', () => {
    const broken = '<html><body>no head</body></html>';

    expect(injectAppName(broken, 'New')).toBe(broken);
  });

  it.each(["Camps $' Co", 'Camps $& Co', 'Camps $` Co', 'Camps $$ Co'])(
    'keeps %s literal',
    (appName) => {
      const html = injectAppName(SHELL, appName);
      const escaped = escapeHtml(appName);

      expect(html).toContain(`<title>${escaped}</title>`);
      expect(html).toContain(`content="${escaped}"></head>`);
      expect(html.match(/<\/head>/g)).toHaveLength(1);
      expect(html.indexOf('<div id=q-app>')).toBeGreaterThan(
        html.indexOf('</head>'),
      );
    },
  );
});
