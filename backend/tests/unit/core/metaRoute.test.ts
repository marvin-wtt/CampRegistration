import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { metaRoute, type PageMetaResolver } from '#core/seo/metaRoute';
import type { PageMeta } from '#core/seo/pageMeta';
import config from '#config/index';
import {
  metaContent,
  SHELL_BODY,
  SHELL_TEMPLATE,
  titleOf,
} from '../../support/shell.js';

/** What the shell handler this route falls through to sends, in these tests. */
const FALLBACK = 'the shell handler';

const meta: PageMeta = {
  title: 'Sommerlager',
  description: 'Berlin',
  url: 'https://example.org/events/1',
};

const directory = path.join(os.tmpdir(), `meta-route-${process.pid}`);
const shellPath = path.join(directory, 'index.html');
const brokenShellPath = path.join(directory, 'broken.html');
const missingShellPath = path.join(directory, 'absent.html');

const serve = (resolve: PageMetaResolver, indexPath = shellPath) => {
  const app = express();

  app.get('/page', metaRoute(resolve, indexPath));
  app.get('/page', (_req, res) => {
    res.type('text').send(FALLBACK);
  });

  return supertest(app);
};

beforeAll(async () => {
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(shellPath, SHELL_TEMPLATE);
  await fs.writeFile(brokenShellPath, '<title>{{#if}}</title>');
});

afterAll(async () => {
  await fs.rm(directory, { recursive: true, force: true });
});

describe('metaRoute', () => {
  it('renders the shell for the page the resolver describes', async () => {
    const { text } = await serve(() => meta)
      .get('/page')
      .expect(200);

    expect(titleOf(text)).toBe('Sommerlager');
    expect(metaContent(text, 'property', 'og:title')).toBe('Sommerlager');
    expect(metaContent(text, 'name', 'description')).toBe('Berlin');
    expect(text).toContain(SHELL_BODY);
  });

  it('names the shell after the deployment', async () => {
    const { text } = await serve(() => meta)
      .get('/page')
      .expect(200);

    expect(metaContent(text, 'name', 'application-name')).toBe(config.appName);
    expect(metaContent(text, 'property', 'og:site_name')).toBe(config.appName);
  });

  it('awaits an asynchronous resolver', async () => {
    const { text } = await serve(() => Promise.resolve(meta))
      .get('/page')
      .expect(200);

    expect(titleOf(text)).toBe('Sommerlager');
  });

  it('falls through when the resolver declines', async () => {
    const { text } = await serve(() => null)
      .get('/page')
      .expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('falls through when there is no build to render', async () => {
    const { text } = await serve(() => meta, missingShellPath)
      .get('/page')
      .expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('falls through when the template does not compile', async () => {
    const { text } = await serve(() => meta, brokenShellPath)
      .get('/page')
      .expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('falls through instead of erroring when the resolver throws', async () => {
    const { text } = await serve(() => {
      throw new Error('boom');
    })
      .get('/page')
      .expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('marks the page shareable but revalidated, and language dependent', async () => {
    const { headers } = await serve(() => meta)
      .get('/page')
      .expect(200);

    expect(headers['cache-control']).toBe('public, no-cache');
    expect(headers.vary).toContain('Accept-Language');
  });

  it('caches each shell separately', async () => {
    // A stale entry keyed only by mtime would serve one shell for the other.
    const rendered = await serve(() => meta)
      .get('/page')
      .expect(200);
    const declined = await serve(() => meta, brokenShellPath)
      .get('/page')
      .expect(200);

    expect(titleOf(rendered.text)).toBe('Sommerlager');
    expect(declined.text).toBe(FALLBACK);
  });
});
