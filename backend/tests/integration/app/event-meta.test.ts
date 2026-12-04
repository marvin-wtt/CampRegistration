import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { appPath } from '#utils/paths';
import config from '#config/index';
import {
  EventFactory,
  EventManagerFactory,
  OrganizationFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
import { generateAccessToken } from './utils/token.js';
import { request } from '../utils/request.js';
import {
  canonicalOf,
  metaContent,
  SHELL_BODY,
  SHELL_TEMPLATE,
  titleOf,
} from '../../support/shell.js';

const indexPath = appPath('..', 'frontend', 'dist', 'spa', 'index.html');

// The backend test job does not build the frontend, so stand the artefact up
// (shared by every test of the shell: workers run in parallel, so a second file
// writing and removing it would pull it out from under this one)
// here and restore whatever was there for a developer running against a build.
let original: string | null = null;

beforeAll(async () => {
  original = await fs.readFile(indexPath, 'utf8').catch(() => null);
  await fs.mkdir(path.dirname(indexPath), { recursive: true });
  await fs.writeFile(indexPath, SHELL_TEMPLATE);
});

afterAll(async () => {
  if (original === null) {
    await fs.rm(indexPath, { force: true });
    return;
  }

  await fs.writeFile(indexPath, original);
});

const createEvent = async (
  data: Parameters<typeof EventFactory.create>[0] = {},
  verificationStatus: 'VERIFIED' | 'PENDING' | 'REJECTED' = 'VERIFIED',
) =>
  EventFactory.create({
    listed: true,
    name: { default: 'Sommerlager' },
    organizer: 'Beispiel e.V.',
    location: { default: 'Berlin' },
    organization: {
      create: OrganizationFactory.build({ verificationStatus }),
    },
    ...data,
  });

const previewOf = (html: string): string | null =>
  metaContent(html, 'property', 'og:title');

describe('GET /events/:eventId (link preview)', () => {
  it('should serve the event name and description', async () => {
    const event = await createEvent();

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(previewOf(text)).toBe('Sommerlager');
    expect(titleOf(text)).toBe('Sommerlager');
    expect(text).toContain('Berlin · Beispiel e.V.');
    expect(text).toContain(`/events/${event.id}"`);
  });

  it('should keep the SPA entry point intact', async () => {
    const event = await createEvent();

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(text).toContain(SHELL_BODY);
  });

  it('should replace the default tags rather than duplicate them', async () => {
    const event = await createEvent();

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(text.match(/og:title/g)).toHaveLength(1);
    expect(text.match(/name="description"/g)).toHaveLength(1);
    expect(text).not.toContain('Built-in description');
  });

  it('should escape event content', async () => {
    const event = await createEvent({
      name: { default: '<script>alert("x")</script>' },
    });

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(text).not.toContain('<script>alert');
  });

  it('should keep an unlisted event out of search results', async () => {
    const event = await createEvent({ listed: false });

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(metaContent(text, 'name', 'robots')).toBe('noindex');
  });

  it('should let search engines index a listed event', async () => {
    const event = await createEvent();

    const { text } = await request().get(`/events/${event.id}`).expect(200);

    expect(text).not.toContain('name="robots"');
  });

  it('should serve the generic shell for an unknown event', async () => {
    const { text } = await request()
      .get('/events/01JB000000000000000000000X')
      .expect(200);

    expect(previewOf(text)).toBe(config.appName);
    expect(titleOf(text)).toBe(config.appName);
  });

  it('should not preview pages that are not an event', async () => {
    const { text } = await request().get('/events').expect(200);

    expect(previewOf(text)).toBe(config.appName);
    expect(titleOf(text)).toBe(config.appName);
  });

  /**
   * ⚠️ The guard-divergence alarm. `eventPubliclyVisible` is the anonymous half
   * of the API route's `eventViewGuard`; if a change narrows one and not the
   * other, exactly one of these two answers moves and this fails.
   *
   * Asserted as an equivalence on purpose — it survives a legitimate change to
   * the visibility rule, unlike a test that pins today's outcome per fixture.
   */
  describe('permission parity with GET /api/v1/events/:eventId', () => {
    const fixtures = [
      ['a verified organization', 'VERIFIED', true],
      ['a verified organization, unlisted', 'VERIFIED', false],
      ['an unverified organization', 'PENDING', true],
      ['a rejected organization', 'REJECTED', true],
    ] as const;

    it.each(fixtures)(
      'should preview an event of %s exactly when the anonymous API serves it',
      async (_label, verificationStatus, listed) => {
        const event = await createEvent({ listed }, verificationStatus);

        const api = await request().get(`/api/v1/events/${event.id}`);
        const { text } = await request().get(`/events/${event.id}`).expect(200);

        expect(previewOf(text) === 'Sommerlager').toBe(api.status === 200);
      },
    );
  });

  /**
   * The preview must be a pure function of the event: a shared cache may hand
   * one viewer's response to the next visitor.
   */
  describe('viewer independence', () => {
    it('should serve identical bytes to a manager, an administrator and a crawler', async () => {
      const event = await createEvent({}, 'PENDING');

      const manager = await UserFactory.create();
      await EventManagerFactory.create({
        event: { connect: { id: event.id } },
        user: { connect: { id: manager.id } },
        role: 'DIRECTOR',
      });
      const administrator = await UserFactory.create({ role: 'ADMIN' });

      const anonymous = await request().get(`/events/${event.id}`).expect(200);
      const asManager = await request()
        .get(`/events/${event.id}`)
        .auth(generateAccessToken(manager), { type: 'bearer' })
        .expect(200);
      const asAdministrator = await request()
        .get(`/events/${event.id}`)
        .auth(generateAccessToken(administrator), { type: 'bearer' })
        .expect(200);

      expect(asManager.text).toBe(anonymous.text);
      expect(asAdministrator.text).toBe(anonymous.text);
    });
  });
});

const applicationName = (html: string): string | null =>
  metaContent(html, 'name', 'application-name');

describe('SPA shell', () => {
  it.each(['/management', '/events', '/some/unknown/path'])(
    'names %s after APP_NAME',
    async (url) => {
      const { text, headers } = await request().get(url).expect(200);

      expect(headers['content-type']).toContain('text/html');
      expect(headers['cache-control']).toBe('no-cache');
      expect(applicationName(text)).toBe(config.appName);
      expect(titleOf(text)).toBe(config.appName);
    },
  );

  it('does not serve the template unrendered at /', async () => {
    const { text } = await request().get('/').expect(200);

    expect(applicationName(text)).toBe(config.appName);
    expect(text).not.toContain('{{');
  });
});

describe('GET / (link preview)', () => {
  it('describes the product in the requested language', async () => {
    const en = await request()
      .get('/')
      .set('Accept-Language', 'en')
      .expect(200);
    const de = await request()
      .get('/')
      .set('Accept-Language', 'de')
      .expect(200);

    expect(titleOf(en.text)).toBe(
      `Event management made simple | ${config.appName}`,
    );
    expect(metaContent(en.text, 'property', 'og:site_name')).toBe(
      config.appName,
    );
    expect(de.text).toContain('Veranstaltungsverwaltung einfach gemacht');
    expect(de.text).toContain('Open-Source-Plattform');
  });

  it('replaces the built-in description rather than adding a second', async () => {
    const { text } = await request().get('/').expect(200);

    expect(text).not.toContain('Built-in description');
    expect(text.match(/name="?description"?/g)).toHaveLength(1);
  });

  it('carries a canonical link to the root', async () => {
    const { text } = await request().get('/').expect(200);

    expect(canonicalOf(text)).toBe('http://localhost:3000/');
  });
});
