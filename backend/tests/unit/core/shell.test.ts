import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { ShellContext } from '@inscriva/common/shell';
import { defaultShellContext, renderShell } from '#core/seo/shell';
import config from '#config/index';
import {
  canonicalOf,
  metaContent,
  SHELL_BODY,
  SHELL_TEMPLATE,
  titleOf,
} from '../../support/shell.js';

const directory = path.join(os.tmpdir(), `shell-${process.pid}`);
const shellPath = path.join(directory, 'index.html');

const render = async (context: ShellContext): Promise<string> => {
  const html = await renderShell(context, shellPath);
  if (html === null) {
    throw new Error('The shell did not render');
  }

  return html;
};

const full: ShellContext = {
  appName: 'Sommerlager Online',
  title: 'Sommerlager',
  description: 'Berlin · Beispiel e.V.',
  url: 'https://example.org/events/1',
  locale: 'de_DE',
  image: 'https://example.org/logo.png',
  robots: 'noindex',
};

beforeAll(async () => {
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(shellPath, SHELL_TEMPLATE);
});

afterAll(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

describe('renderShell', () => {
  it('names the shell after the deployment by default', async () => {
    const html = await render(defaultShellContext());

    expect(titleOf(html)).toBe(config.appName);
    expect(metaContent(html, 'name', 'application-name')).toBe(config.appName);
    expect(metaContent(html, 'property', 'og:site_name')).toBe(config.appName);
    expect(metaContent(html, 'property', 'og:title')).toBe(config.appName);
  });

  it('keeps the build-time description when the page has none', async () => {
    const html = await render(defaultShellContext());

    // Quasar fills it in at build time, as `productDescription`.
    expect(metaContent(html, 'name', 'description')).toBe(
      'Built-in description',
    );
  });

  it('writes every tag of a full preview exactly once', async () => {
    const html = await render(full);

    expect(titleOf(html)).toBe('Sommerlager');
    expect(metaContent(html, 'name', 'application-name')).toBe(
      'Sommerlager Online',
    );
    expect(metaContent(html, 'name', 'description')).toBe(
      'Berlin · Beispiel e.V.',
    );
    expect(metaContent(html, 'name', 'robots')).toBe('noindex');
    expect(canonicalOf(html)).toBe('https://example.org/events/1');
    expect(metaContent(html, 'property', 'og:title')).toBe('Sommerlager');
    expect(metaContent(html, 'property', 'og:description')).toBe(
      'Berlin · Beispiel e.V.',
    );
    expect(metaContent(html, 'property', 'og:url')).toBe(
      'https://example.org/events/1',
    );
    expect(metaContent(html, 'property', 'og:locale')).toBe('de_DE');
    expect(metaContent(html, 'property', 'og:image')).toBe(
      'https://example.org/logo.png',
    );
  });

  it('omits the optional tags it has no value for', async () => {
    const html = await render({ appName: 'X', title: 'Y' });

    expect(metaContent(html, 'name', 'robots')).toBeNull();
    expect(canonicalOf(html)).toBeNull();
    expect(metaContent(html, 'property', 'og:url')).toBeNull();
    expect(metaContent(html, 'property', 'og:locale')).toBeNull();
    expect(metaContent(html, 'property', 'og:image')).toBeNull();
  });

  it('announces a large card only when there is an image', async () => {
    expect(metaContent(await render(full), 'name', 'twitter:card')).toBe(
      'summary_large_image',
    );
    expect(
      metaContent(
        await render({ ...full, image: undefined }),
        'name',
        'twitter:card',
      ),
    ).toBe('summary');
  });

  it.each([
    ['markup', '<script>alert(1)</script>'],
    ['quotes', 'Say "hi" & \'bye\''],
    ['replacement patterns', "Camps $' $& $$ Co"],
    ['template syntax', '{{appName}} {{#if x}}'],
  ])('escapes %s in every value', async (_, value) => {
    const html = await render({
      ...full,
      appName: value,
      title: value,
      description: value,
    });

    // No value can open a tag or close the attribute it sits in…
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('"hi"');
    // …nor move the document around it.
    expect(html.match(/<head>/g)).toHaveLength(1);
    expect(html.match(/<\/head>/g)).toHaveLength(1);
    expect(html.indexOf(SHELL_BODY)).toBeGreaterThan(html.indexOf('</head>'));
  });

  it('keeps the body untouched', async () => {
    expect(await render(full)).toContain(SHELL_BODY);
  });
});

describe('renderShell failures', () => {
  const write = async (name: string, content: string) => {
    const file = path.join(directory, name);
    await fs.writeFile(file, content);

    return file;
  };

  it('returns null when there is no build', async () => {
    expect(
      await renderShell(full, path.join(directory, 'absent.html')),
    ).toBeNull();
  });

  it('returns null for a template that does not parse', async () => {
    const file = await write('broken.html', '<title>{{#if}}</title>');

    expect(await renderShell(full, file)).toBeNull();
  });

  it('returns null for a template that uses an unknown helper', async () => {
    const file = await write('helper.html', '<title>{{shout title}}</title>');

    expect(await renderShell(full, file)).toBeNull();
  });

  it('serves a template-free shell as it is', async () => {
    const plain = '<html><head><title>Plain</title></head><body></body></html>';
    const file = await write('plain.html', plain);

    expect(await renderShell(full, file)).toBe(plain);
  });

  it('picks up a rebuilt shell', async () => {
    const file = await write('rebuilt.html', '<title>{{title}} one</title>');
    expect(await renderShell(full, file)).toBe(
      '<title>Sommerlager one</title>',
    );

    // A later mtime, as a rebuild would leave.
    await fs.writeFile(file, '<title>{{title}} two</title>');
    const later = new Date(Date.now() + 5_000);
    await fs.utimes(file, later, later);

    expect(await renderShell(full, file)).toBe(
      '<title>Sommerlager two</title>',
    );
  });
});
