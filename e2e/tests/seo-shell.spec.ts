import { test, expect } from '../support/fixtures';
import type { APIResponse, Page } from '@playwright/test';

// The SPA shell (frontend/index.html) is a Handlebars template the backend
// renders per page. These run against the real production build, so they catch
// what the backend's own tests (which render a fixture) cannot: the minifier
// dropping attribute quotes, Quasar prefixing `href`s, a template that no
// longer compiles, or a path served without rendering.
//
// The HTML is fetched with `page.request`, i.e. as served — before the SPA
// boots and rewrites the title — and with `page` so the fixture seeds first.

// From the e2e seed (backend/prisma/seeders/e2e/event.seeder.ts).
const LISTED_EVENT = { id: '01JHP0CXJFR4MQS8SF1HQJCY38', name: 'Simple Event' };
const UNLISTED_EVENT = '01JHP0CXJFR4MQS8SF1HQJCG01';

/** The `content` of every `<meta {attribute}="{key}">` in the document. */
function metaContents(
  html: string,
  attribute: 'name' | 'property',
  key: string,
): string[] {
  const pattern = new RegExp(
    `<meta ${attribute}="${key.replace(/[.:]/g, '\\$&')}" content="([^"]*)"`,
    'g',
  );

  return [...html.matchAll(pattern)].map((match) => match[1]);
}

/** The single `content` of `<meta {attribute}="{key}">`, failing on duplicates. */
function metaContent(
  html: string,
  attribute: 'name' | 'property',
  key: string,
): string | null {
  const contents = metaContents(html, attribute, key);
  expect(contents.length, `<meta ${attribute}="${key}"> count`).toBeLessThan(2);

  return contents[0] ?? null;
}

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const titleOf = (html: string): string | null =>
  /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? null;

const canonicalOf = (html: string): string | null =>
  /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1] ?? null;

/** Undoes the escaping the template applies to every value. */
const unescape = (value: string): string =>
  value
    .replaceAll('&quot;', '"')
    .replaceAll('&#x27;', "'")
    .replaceAll('&#x60;', '`')
    .replaceAll('&#x3D;', '=')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

async function shellOf(
  page: Page,
  path: string,
  language = 'en',
): Promise<string> {
  const response: APIResponse = await page.request.get(path, {
    headers: { 'Accept-Language': language },
  });

  expect(response.status(), `GET ${path}`).toBe(200);
  expect(response.headers()['content-type']).toContain('text/html');

  return response.text();
}

test.describe('SPA shell', () => {
  for (const path of [
    '/',
    '/login',
    '/events',
    `/events/${LISTED_EVENT.id}`,
    '/some/unknown/path',
  ]) {
    test(`${path} is served rendered`, async ({ page }) => {
      const html = await shellOf(page, path);

      // A template tag left in the output means the page was not rendered.
      expect(html).not.toContain('{{');
      expect(html.match(/<title>/g)).toHaveLength(1);
      expect(metaContent(html, 'name', 'application-name')).toBeTruthy();
      expect(metaContents(html, 'name', 'description')).toHaveLength(1);
      // The SPA's entry point survived.
      expect(html).toContain('<div id="q-app"></div>');
    });
  }

  test('the UI is named after the served application-name', async ({
    page,
  }) => {
    const html = await shellOf(page, '/');
    const appName = unescape(
      metaContent(html, 'name', 'application-name') ?? '',
    );

    await page.goto('/');

    await expect(page.getByTestId('app-brand-name')).toHaveText(appName);
    await expect(page).toHaveTitle(
      new RegExp(` \\| ${escapeRegExp(appName)}$`),
    );
  });
});

test.describe('homepage preview', () => {
  test('describes the product and links to itself', async ({ page }) => {
    const html = await shellOf(page, '/');
    const appName = metaContent(html, 'name', 'application-name');

    expect(titleOf(html)).toBe(`Event management made simple | ${appName}`);
    expect(metaContent(html, 'property', 'og:site_name')).toBe(appName);
    expect(metaContent(html, 'name', 'description')).toContain(
      'open-source platform',
    );

    // Absolute — a relative `href` here means Quasar's public-path prefix
    // reached the templated canonical link.
    const canonical = canonicalOf(html);
    expect(canonical).toMatch(/^https?:\/\/[^/]+\/$/);
    expect(metaContent(html, 'property', 'og:url')).toBe(canonical);
    expect(metaContent(html, 'name', 'robots')).toBeNull();
  });

  test('speaks the requested language', async ({ page }) => {
    const html = await shellOf(page, '/', 'de');

    expect(titleOf(html)).toMatch(/^Veranstaltungsverwaltung einfach gemacht/);
    expect(metaContent(html, 'property', 'og:locale')).toMatch(/^de(_DE)?$/);
  });
});

test.describe('event preview', () => {
  test('a listed event previews its name and links to itself', async ({
    page,
  }) => {
    const html = await shellOf(page, `/events/${LISTED_EVENT.id}`);

    expect(titleOf(html)).toBe(LISTED_EVENT.name);
    expect(metaContent(html, 'property', 'og:title')).toBe(LISTED_EVENT.name);
    expect(canonicalOf(html)).toMatch(
      new RegExp(`^https?://[^/]+/events/${LISTED_EVENT.id}$`),
    );
    expect(metaContent(html, 'name', 'robots')).toBeNull();
    // Not the build's default description: the event's own dates and place.
    expect(metaContent(html, 'name', 'description')).not.toBe(
      metaContent(await shellOf(page, '/login'), 'name', 'description'),
    );
  });

  test('an unlisted event is kept out of search results', async ({ page }) => {
    const html = await shellOf(page, `/events/${UNLISTED_EVENT}`);

    expect(metaContent(html, 'name', 'robots')).toBe('noindex');
  });
});
