import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { EventWithRelations } from '#app/event/event.types';
import { registerRouteModelBinding } from '#core/router/router';
import extensions from '#core/router/extension.middleware';
import {
  metaContent,
  SHELL_BODY,
  SHELL_TEMPLATE,
  titleOf,
} from '../../support/shell.js';

/** What the shell handler the router falls through to sends, in these tests. */
const FALLBACK = 'the shell handler';

const buildEvent = (
  verificationStatus: 'VERIFIED' | 'PENDING',
): EventWithRelations =>
  ({
    id: '01JB000000000000000000000X',
    organizationId: '01JB0000000000000000000ORG',
    organization: {
      id: '01JB0000000000000000000ORG',
      name: 'Beispiel e.V.',
      verificationStatus,
    },
    listed: true,
    registrationOpensAt: null,
    registrationClosesAt: null,
    confirmationMode: 'AUTOMATIC',
    countries: ['de'],
    name: { default: 'Sommerlager' },
    organizer: 'Beispiel e.V.',
    contactEmail: 'info@example.org',
    maxParticipants: 30,
    minAge: 8,
    maxAge: 14,
    // Midday: dates render in the runtime's timezone (see event.meta.ts).
    startAt: new Date('2026-07-12T12:00:00.000Z'),
    endAt: new Date('2026-07-26T12:00:00.000Z'),
    price: 100,
    location: { default: 'Berlin' },
    freePlaces: 5,
    registrations: [],
    hasLogo: false,
    hasBanner: false,
  }) as unknown as EventWithRelations;

const events = new Map<string, EventWithRelations>([
  ['verified', buildEvent('VERIFIED')],
  ['pending', buildEvent('PENDING')],
]);

// The binding must exist before the router is created — `createRouter()` copies
// the registry at construction (and later registrations back-fill it).
registerRouteModelBinding('event', (_req, id) => events.get(id) ?? null);

const indexPath = path.join(
  os.tmpdir(),
  `event-meta-shell-${process.pid}.html`,
);
let request: supertest.Agent;

beforeAll(async () => {
  await fs.writeFile(indexPath, SHELL_TEMPLATE);

  const { createEventMetaRouter } =
    await import('#app/event/event-meta.routes');
  const app = express();
  const router = createEventMetaRouter(indexPath);

  // The request extensions the router expects from its mount context, exactly
  // as `#routes/web` provides them.
  app.use(extensions);

  app.use(router);
  app.get('*splat', (_req, res) => {
    res.type('text').send(FALLBACK);
  });

  request = supertest(app);
});

afterAll(async () => {
  await fs.rm(indexPath, { force: true });
});

describe('event meta router', () => {
  it('renders the head of a publicly visible event', async () => {
    const { text } = await request.get('/events/verified').expect(200);

    expect(metaContent(text, 'property', 'og:title')).toBe('Sommerlager');
    expect(titleOf(text)).toBe('Sommerlager');
    expect(text).toContain('Berlin · Beispiel e.V.');
    expect(text).toContain(SHELL_BODY);
  });

  it('falls through for an event of an unverified organization', async () => {
    const { text } = await request.get('/events/pending').expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('falls through for an unknown event', async () => {
    const { text } = await request.get('/events/nope').expect(200);

    expect(text).toBe(FALLBACK);
  });

  it('honours Accept-Language', async () => {
    const { text } = await request
      .get('/events/verified')
      .set('Accept-Language', 'de-DE')
      .expect(200);

    expect(text).toContain('12.–26.07.2026');
  });
});
