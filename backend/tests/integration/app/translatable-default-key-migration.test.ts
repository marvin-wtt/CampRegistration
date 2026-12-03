import { describe, expect, it } from 'vitest';
import { EventFactory } from '../../../prisma/factories/index.js';
import prisma from '../utils/prisma.js';
import { up } from '../../../prisma/migrations/20261201120000_translatable_default_key/migration.js';

// Rows as written before the migration: the column types no longer allow it.
const bare = (text: string) => text as never;

describe('data migration: translatable_default_key', () => {
  const run = () => prisma.$transaction((tx) => up(tx));

  it('stores bare texts as untranslated text and keeps records', async () => {
    const event = await EventFactory.create({
      name: bare('Sommercamp'),
      location: { de: 'Berlin', en: 'Berlin' },
    });
    const room = await prisma.room.create({
      data: { eventId: event.id, name: bare('Room 1') },
    });

    await run();

    expect(
      await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: { name: true, location: true },
      }),
    ).toEqual({
      name: { default: 'Sommercamp' },
      location: { de: 'Berlin', en: 'Berlin' },
    });
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id: room.id } })).name,
    ).toEqual({ default: 'Room 1' });
  });

  it('leaves a missing optional text null', async () => {
    const event = await EventFactory.create({ location: null as never });

    await run();

    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } }))
        .location,
    ).toBeNull();
  });

  it('wraps the texts nested in table templates and privacy notices', async () => {
    const event = await EventFactory.create();
    const template = await prisma.tableTemplate.create({
      data: {
        eventId: event.id,
        data: {
          title: 'Overview',
          columns: [{ name: 'a', label: 'First name' }, { name: 'b' }],
        },
      },
    });
    const notice = await prisma.privacyNoticeVersion.create({
      data: {
        scope: 'EVENT',
        scopeId: event.id,
        version: 1,
        content: {
          additional: 'Extra',
          purposes: [{ key: 'custom:a', legalBasis: null, label: 'Photos' }],
          retention: {
            months: 12,
            exceptions: [{ scope: 'custom:a', reason: 'Tax law' }],
          },
        } as never,
      },
    });

    await run();

    expect(
      (
        await prisma.tableTemplate.findUniqueOrThrow({
          where: { id: template.id },
        })
      ).data,
    ).toEqual({
      title: { default: 'Overview' },
      columns: [{ name: 'a', label: { default: 'First name' } }, { name: 'b' }],
    });
    expect(
      (
        await prisma.privacyNoticeVersion.findUniqueOrThrow({
          where: { id: notice.id },
        })
      ).content,
    ).toEqual({
      additional: { default: 'Extra' },
      purposes: [
        { key: 'custom:a', legalBasis: null, label: { default: 'Photos' } },
      ],
      retention: {
        months: 12,
        exceptions: [{ scope: 'custom:a', reason: { default: 'Tax law' } }],
      },
    });
  });

  it('drops blank entries, leaving an optional text without any null', async () => {
    const event = await EventFactory.create({
      name: { de: 'Sommercamp', fr: '' },
      location: { de: ' ', fr: '' },
    });
    const room = await prisma.room.create({
      data: { eventId: event.id, name: { de: '' } },
    });

    await run();

    expect(
      await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
        select: { name: true, location: true },
      }),
    ).toEqual({ name: { de: 'Sommercamp' }, location: null });
    // A required text keeps its entries, for its editor to ask for text.
    expect(
      (await prisma.room.findUniqueOrThrow({ where: { id: room.id } })).name,
    ).toEqual({ de: '' });
  });

  it('changes nothing when run again', async () => {
    const event = await EventFactory.create({ name: bare('Sommercamp') });

    await run();
    await run();

    expect(
      (await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).name,
    ).toEqual({ default: 'Sommercamp' });
  });
});
