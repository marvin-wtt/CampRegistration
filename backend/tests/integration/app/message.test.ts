import { describe, expect, it } from 'vitest';
import {
  EventFactory,
  EventManagerFactory,
  RegistrationFactory,
  UserFactory,
  MessageFactory,
  MessageDeliveryFactory,
  MessageTemplateFactory,
  FileFactory,
} from '../../../prisma/factories/index.js';
import { generateAccessToken } from './utils/token.js';
import { request } from '../utils/request.js';
import { ulid } from 'ulidx';
import prisma from '../utils/prisma.js';
import { messageCreateBody } from './fixtures/message.fixture.js';
import crypto from 'crypto';
import { uploadFile } from './utils/file.js';
import { expectEmailCount, expectEmailWith } from '../utils/mail.js';
import { Registration, Message, User } from '#generated/prisma/client';
import Handlebars from 'handlebars';
import sanitizeHtml from 'sanitize-html';
import { formatMoney, fromMinorUnits } from '@inscriva/common/utils';

// The message body is HTML: Handlebars escapes interpolated values, then
// sanitize-html re-encodes the result (`&#x27;` back to `'`, `&` stays `&amp;`).
// Faker fields such as the company name can contain those characters, so
// expected body values go through the same two steps. Subjects are never escaped.
const esc = (value: unknown): string =>
  sanitizeHtml(Handlebars.escapeExpression(String(value)));

const crateEventWithManager = async (
  eventCreateData?: Parameters<(typeof EventFactory)['create']>[0],
  role = 'DIRECTOR',
) => {
  const user = await UserFactory.create();
  const accessToken = generateAccessToken(user);

  const event = await EventFactory.create(eventCreateData);
  await EventManagerFactory.create({
    user: { connect: { id: user.id } },
    event: { connect: { id: event.id } },
    role,
  });

  return { user, accessToken, event };
};

const createMessageForEvent = async (eventId: string, userId?: string) => {
  const message = await MessageFactory.create({
    event: { connect: { id: eventId } },
    sentBy: userId ? { connect: { id: userId } } : undefined,
  });

  return { message };
};

const createSentMessageForEvent = async (eventId: string) => {
  const message = await MessageFactory.create({
    event: { connect: { id: eventId } },
  });
  const registration = await RegistrationFactory.create({
    event: { connect: { id: eventId } },
  });
  const delivery = await MessageDeliveryFactory.create({
    message: { connect: { id: message.id } },
    registration: { connect: { id: registration.id } },
    to: 'recipient@example.com',
  });

  return { message, delivery, registration };
};

const assertMessageResource = (data: unknown, actual: Message, user: User) => {
  expect(data).toStrictEqual({
    id: actual.id,
    subject: actual.subject,
    body: actual.body,
    priority: actual.priority,
    replyTo: actual.replyTo ?? null,
    attachments: [],
    recipients: [],
    sentBy: {
      id: user.id,
      name: user.name,
    },
    createdAt: actual.createdAt.toISOString(),
  });
};

describe('/api/v1/events/:eventId/messages', () => {
  const createEventWithDifferentManager = async () => {
    const user = await UserFactory.create();
    // Manager with wrong event but correct user
    await EventManagerFactory.create({
      user: { connect: { id: user.id } },
      event: { create: EventFactory.build() },
    });
    const event = await EventFactory.create();
    // Manager with correct event but wrong user
    await EventManagerFactory.create({
      user: { create: UserFactory.build() },
      event: { connect: { id: event.id } },
    });
    const accessToken = generateAccessToken(user);

    return { user, accessToken, event };
  };

  describe.todo('POST /api/v1/events/:eventId/messages/:messageId/resend');

  describe('POST /api/v1/events/:eventId/messages/', () => {
    const assertMessages = async (
      messageId: string,
      expected: {
        body: string;
        subject: string;
        priority: string;
        emails: string[];
        replyTo: string | string[];
      }[],
    ) => {
      const emailCount = expected.reduce((acc, curr) => {
        return acc + curr.emails.length;
      }, 0);

      expectEmailCount(emailCount);

      for (const entry of expected) {
        for (const email of entry.emails) {
          const models = await prisma.messageDelivery.findMany({
            where: {
              messageId,
              to: email,
            },
          });

          expect(models).toHaveLength(1);

          const model = models[0];
          expect(model).toBeDefined();
          expect(model).toHaveProperty('subject', entry.subject);
          expect(model).toHaveProperty(
            'body',
            expect.stringContaining(entry.body),
          );
          expect(model).toHaveProperty('priority', entry.priority);

          expectEmailWith({
            to: email,
            subject: expect.stringContaining(entry.subject),
            html: expect.stringContaining(entry.body),
            replyTo: entry.replyTo,
            priority: entry.priority as 'high' | 'normal' | 'low',
          });
        }
      }
    };

    it('should respond with `201` status code', async () => {
      const { user, event, accessToken } = await crateEventWithManager();

      const registrationA = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Max',
        },
        emails: ['test@example.com'],
        group: 'de',
        quotedAmount: 12345,
        currency: 'EUR',
      });

      // Registered before quotes: its price stays empty.
      const registrationB = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Tom',
        },
        emails: ['mail1@example.com', 'mail2@example.com'],
      });

      const data = {
        registrationIds: [registrationA.id, registrationB.id],
        subject:
          'Hi, {{ registration.data.first_name }}, welcome to {{ event.name }}',
        body:
          'Hello {{ registration.data.first_name }}, the min age is {{ event.minAge }}. {{ event.maxAge }} ' +
          '{{ event.maxParticipants }} {{ event.location }} {{ event.organizer }} {{ event.price }} ' +
          '[{{ registration.priceWithCurrency }}]',
        priority: 'high',
      };

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data?.subject).toBe(data.subject);
      expect(body.data?.body).toBe(data.body);
      expect(body.data?.priority).toBe(data.priority);
      expect(body.data?.sentBy).toStrictEqual({ id: user.id, name: user.name });

      // The sender is persisted on the message row.
      const stored = await prisma.message.findUnique({
        where: { id: body.data.id },
      });
      expect(stored?.sentByUserId).toBe(user.id);

      // In major units, as in forms.
      const price = fromMinorUnits(event.price as number, event.currency);

      await assertMessages(body.data.id, [
        {
          subject: `Hi, ${registrationA.data.first_name}, welcome to ${event.name.default}`,
          body:
            `Hello ${esc(registrationA.data.first_name)}, the min age is ${esc(event.minAge)}. ` +
            `${esc(event.maxAge)} ${esc(event.maxParticipants as number)} ${esc(event.location?.default)} ${esc(event.organizer as string)} ${esc(price)} ` +
            `[${esc(formatMoney(12345, 'EUR', registrationA.locale))}]`,
          priority: 'high',
          replyTo: event.contactEmail as string,
          emails: registrationA.emails!,
        },
        {
          subject: `Hi, ${registrationB.data.first_name}, welcome to ${event.name.default}`,
          body:
            `Hello ${esc(registrationB.data.first_name)}, the min age is ${esc(event.minAge)}. ` +
            `${esc(event.maxAge)} ${esc(event.maxParticipants as number)} ${esc(event.location?.default)} ${esc(event.organizer as string)} ${esc(price)} []`,
          priority: 'high',
          replyTo: event.contactEmail as string,
          emails: registrationB.emails!,
        },
      ]);
    });

    it('should respond with `201` status code with translated event fields', async () => {
      const { event, accessToken } = await crateEventWithManager({
        countries: ['de', 'fr'],
        name: { de: 'Test Event DE', fr: 'Test Event FR' },
        organizer: { de: 'Organizer DE', fr: 'Organizer FR' },
        location: { de: 'Location DE', fr: 'Location FR' },
        contactEmail: { de: 'de@email.com', fr: 'fr@email.com' },
        maxParticipants: { de: 8, fr: 9 },
      });

      const registrationA = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Max',
        },
        emails: ['test@example.com'],
        group: 'de',
      });

      const registrationB = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Tom',
        },
        emails: ['mail1@example.com', 'mail2@example.com'],
        group: 'fr',
      });

      const registrationC = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Paula',
        },
        emails: ['some@example.com'],
        group: undefined,
      });

      const data = {
        registrationIds: [registrationA.id, registrationB.id, registrationC.id],
        subject:
          'Hi, {{ registration.data.first_name  }}, welcome to {{ event.name }}',
        body:
          'Hello {{ registration.data.first_name  }}, {{ event.organizer }} ' +
          '{{ event.location }} {{ event.maxParticipants }}',
      };

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      const eventAttribute = <T extends string | number>(
        attr: T | Record<string, T> | null,
        locale: string,
      ): T => {
        if (typeof attr !== 'object' || attr === null) {
          throw new Error('Expected attribute to be an object');
        }
        return attr[locale];
      };

      const createExpectedResult = (
        registration: Registration,
        locale: string,
      ) => ({
        subject: `Hi, ${registration.data.first_name}, welcome to ${eventAttribute(event.name, locale)}`,
        body: `Hello ${esc(registration.data.first_name)}, ${esc(eventAttribute(event.organizer, locale))} ${esc(eventAttribute(event.location, locale))} ${esc(eventAttribute(event.maxParticipants, locale))}`,
        priority: 'normal',
        replyTo: eventAttribute(event.contactEmail, locale),
        emails: registration.emails!,
      });

      await assertMessages(body.data.id, [
        createExpectedResult(registrationA, 'de'),
        createExpectedResult(registrationB, 'fr'),
        // Without a country, no group is guessed: every group's contact is
        // named, and the texts follow the registration's own language.
        {
          subject: 'Hi, Paula, welcome to Test Event DE',
          body: `Hello Paula, ${esc('Organizer DE / Organizer FR')} Location DE 17`,
          priority: 'normal',
          replyTo: ['de@email.com', 'fr@email.com'],
          emails: registrationC.emails!,
        },
      ]);
    });

    it('should leave special-category answers out of the mail', async () => {
      const { event, accessToken } = await crateEventWithManager({
        form: {
          elements: [
            { type: 'text', name: 'first_name' },
            {
              type: 'comment',
              name: 'allergies',
              privacyCategory: 'allergies',
            },
          ],
        },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: { first_name: 'Max', allergies: 'nuts' },
        emails: ['test@example.com'],
      });

      // Neither by name nor by walking every answer, shown or stored.
      const template =
        '{{ registration.data.first_name }}|{{ registration.data.allergies }}|' +
        '{{#each registration.data}}{{this}};{{/each}}|' +
        '{{#each registration.values.data}}{{this}};{{/each}}|' +
        '{{#if (eq registration.values.data.allergies "nuts")}}leak{{/if}}';
      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [registration.id],
          subject: 'Hello',
          body: template,
          priority: 'normal',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      await assertMessages(body.data.id, [
        {
          subject: 'Hello',
          body: 'Max||Max;|Max;|',
          priority: 'normal',
          replyTo: event.contactEmail as string,
          emails: ['test@example.com'],
        },
      ]);
    });

    it('should compare stored answers, whatever language the labels are in', async () => {
      const { event, accessToken } = await crateEventWithManager({
        form: {
          elements: [
            {
              type: 'radiogroup',
              name: 'diet',
              choices: [
                {
                  value: 'veg',
                  text: { default: 'Veggie', de: 'Vegetarisch' },
                },
              ],
            },
          ],
        },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: { diet: 'veg' },
        emails: ['test@example.com'],
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [registration.id],
          subject: 'Hello',
          body: '{{#if (eq registration.values.data.diet "veg")}}yes{{else}}no{{/if}}',
          priority: 'normal',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      await assertMessages(body.data.id, [
        {
          subject: 'Hello',
          body: 'yes',
          priority: 'normal',
          replyTo: event.contactEmail as string,
          emails: ['test@example.com'],
        },
      ]);
    });

    it('should send the subject as plain text without HTML entities', async () => {
      const { event, accessToken } = await crateEventWithManager({
        name: { default: "Camp d'enfants & <co>" },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        emails: ['test@example.com'],
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [registration.id],
          subject: "Liste d'attente – {{ event.name }}",
          body: 'Body',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      const subject = "Liste d'attente – Camp d'enfants & <co>";
      expectEmailWith({ subject });
      const delivery = await prisma.messageDelivery.findFirstOrThrow({
        where: { messageId: body.data.id },
      });
      expect(delivery.subject).toBe(subject);
    });

    it('should flatten a subject saved as rich-text HTML', async () => {
      const { event, accessToken } = await crateEventWithManager({
        name: { default: "Camp d'enfants" },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        emails: ['test@example.com'],
      });

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send({
          registrationIds: [registration.id],
          subject: '<p>Q&amp;A – {{ event.name }}</p>',
          body: 'Body',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expectEmailWith({ subject: "Q&A – Camp d'enfants" });
    });

    it('should respond with `201` status code with attachments', async () => {
      const sessionId = crypto.randomUUID();
      const { event, accessToken } = await crateEventWithManager({
        countries: ['de', 'fr'],
        name: { de: 'Test Event DE', fr: 'Test Event FR' },
        organizer: { de: 'Organizer DE', fr: 'Organizer FR' },
        location: { de: 'Location DE', fr: 'Location FR' },
        contactEmail: { de: 'de@email.com', fr: 'fr@email.com' },
        maxParticipants: { de: 8, fr: 9 },
      });

      const file1Name = crypto.randomUUID() + '.pdf';
      const file2Name = crypto.randomUUID() + '.pdf';
      await uploadFile('blank.pdf', file1Name);
      await uploadFile('blank.pdf', file2Name);

      const file1 = await FileFactory.create({
        field: sessionId,
        name: file1Name,
      });
      const file2 = await FileFactory.create({
        field: sessionId,
        name: file2Name,
      });

      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Max',
        },
        emails: ['test@example.com'],
        group: 'de',
      });

      const data = {
        registrationIds: [registration.id],
        subject:
          'Hi, {{ registration.data.first_name  }}, welcome to {{ event.name }}',
        body:
          'Hello {{ registration.data.first_name  }}, {{ event.organizer }} ' +
          '{{ event.location }} {{ event.maxParticipants }}',
        attachmentIds: [file1.id, file2.id],
      };

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send(data)
        .setSessionId(sessionId)
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data).toHaveProperty('attachments');
      expect(body.data.attachments).toHaveLength(2);

      const files = await prisma.file.findMany({
        where: {
          messageDelivery: {
            messageId: body.data.id,
          },
        },
      });

      expect(files.length).toBe(2);

      expectEmailWith({
        to: 'test@example.com',
      });
    });

    it('should respond with `400` status code with invalid attachments', async () => {
      const sessionId = crypto.randomUUID();
      const { event, accessToken } = await crateEventWithManager({
        countries: ['de', 'fr'],
        name: { de: 'Test Event DE', fr: 'Test Event FR' },
        organizer: { de: 'Organizer DE', fr: 'Organizer FR' },
        location: { de: 'Location DE', fr: 'Location FR' },
        contactEmail: { de: 'de@email.com', fr: 'fr@email.com' },
        maxParticipants: { de: 8, fr: 9 },
      });

      const file1 = await FileFactory.create({
        field: crypto.randomUUID(),
      });
      const file2 = await FileFactory.create({
        field: sessionId,
      });

      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Max',
        },
        emails: ['test@example.com'],
        group: 'de',
      });

      const data = {
        registrationIds: [registration.id],
        subject:
          'Hi, {{ registration.data.first_name  }}, welcome to {{ event.name }}',
        body:
          'Hello {{ registration.data.first_name  }}, {{ event.organizer }} ' +
          '{{ event.location }} {{ event.maxParticipants }}',
        attachmentIds: [file1.id, file2.id],
      };

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send(data)
        .setSessionId(sessionId)
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it.each(messageCreateBody)(
      'should respond with `$expected` status code when $name',
      async ({ data, expected }) => {
        const { event, accessToken } = await crateEventWithManager();
        const registration = await RegistrationFactory.create({
          event: { connect: { id: event.id } },
        });

        // Set real registration id
        if (
          'registrationIds' in data &&
          Array.isArray(data.registrationIds) &&
          data.registrationIds.length > 0
        ) {
          data.registrationIds[0] = registration.id;
        }

        await request()
          .post(`/api/v1/events/${event.id}/messages`)
          .send(data)
          .auth(accessToken, { type: 'bearer' })
          .expect(expected);
      },
    );

    it('should respond with `400` status code when a registration does not exist', async () => {
      const { event, accessToken } = await crateEventWithManager();

      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: {
          first_name: 'Max',
        },
        emails: ['test@example.com'],
      });

      const data = {
        registrationIds: [registration.id, ulid()],
        subject: 'Subject',
        body: 'Body',
      };

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it.each([
      { role: 'DIRECTOR', expectedStatus: 201 },
      { role: 'COORDINATOR', expectedStatus: 201 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } = await crateEventWithManager(
          undefined,
          role,
        );
        const registration = await RegistrationFactory.create({
          event: { connect: { id: event.id } },
          emails: ['test@example.com'],
        });

        const data = {
          registrationIds: [registration.id],
          subject: 'Test Subject',
          body: 'Test Body',
        };

        await request()
          .post(`/api/v1/events/${event.id}/messages`)
          .send(data)
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it('should respond with `403` status code when user is not event manager', async () => {
      const { event, accessToken } = await createEventWithDifferentManager();

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();

      await request()
        .post(`/api/v1/events/${event.id}/messages`)
        .send()
        .expect(401);
    });
  });

  describe('POST /api/v1/events/:eventId/messages/preview', () => {
    it('should render the placeholders for the registration without sending', async () => {
      const { event, accessToken } = await crateEventWithManager({
        name: { default: "Camp d'enfants" },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        firstName: 'Max',
        emails: ['test@example.com'],
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send({
          registrationId: registration.id,
          subject: '{{ event.name }}',
          body: '<p>Hi {{ registration.computedData.firstName }}</p>',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toStrictEqual({
        subject: "Camp d'enfants",
        body: '<p>Hi Max</p>',
      });
      expectEmailCount(0);
      expect(await prisma.messageDelivery.count()).toBe(0);
      expect(await prisma.message.count()).toBe(0);
    });

    it('should leave special-category answers out of the preview', async () => {
      const { event, accessToken } = await crateEventWithManager({
        form: {
          elements: [
            { type: 'text', name: 'first_name' },
            {
              type: 'comment',
              name: 'allergies',
              privacyCategory: 'allergies',
            },
          ],
        },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        data: { first_name: 'Max', allergies: 'nuts' },
        emails: ['test@example.com'],
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send({
          registrationId: registration.id,
          subject: 'Hello',
          body: '<p>{{ registration.data.first_name }}|{{ registration.data.allergies }}</p>',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.body).toBe('<p>Max|</p>');
    });

    it("should fill in the event's texts in the language of the registration's country", async () => {
      const { event, accessToken } = await crateEventWithManager({
        countries: ['de', 'fr'],
        name: { de: 'Sommerlager', fr: 'Colonie de vacances' },
      });
      // Reads the app in German, but belongs to the French group: the French
      // group's template is French, so the name inside it must be too.
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
        group: 'fr',
        locale: 'de',
        emails: ['test@example.com'],
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send({
          registrationId: registration.id,
          subject: '{{ event.name }}',
          body: '<p>{{ event.name }}</p>',
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toStrictEqual({
        subject: 'Colonie de vacances',
        body: '<p>Colonie de vacances</p>',
      });
    });

    it.each([
      { name: 'an unclosed block', body: '{{#if registration.id}}Hi' },
      { name: 'an unknown helper', body: '{{shout registration.id}}' },
    ])('should respond with `400` status code for $name', async ({ body }) => {
      const { event, accessToken } = await crateEventWithManager();
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
      });

      await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send({ registrationId: registration.id, subject: 'Subject', body })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `400` status code when the registration is not in the event', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const other = await RegistrationFactory.create({
        event: { create: EventFactory.build() },
      });

      await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send({ registrationId: other.id, subject: 'Subject', body: 'Body' })
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } = await crateEventWithManager(
          undefined,
          role,
        );
        const registration = await RegistrationFactory.create({
          event: { connect: { id: event.id } },
        });

        await request()
          .post(`/api/v1/events/${event.id}/messages/preview`)
          .send({
            registrationId: registration.id,
            subject: 'Subject',
            body: 'Body',
          })
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();

      await request()
        .post(`/api/v1/events/${event.id}/messages/preview`)
        .send()
        .expect(401);
    });
  });

  describe('GET /api/v1/events/:eventId/messages/', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } = await crateEventWithManager(
          undefined,
          role,
        );

        await request()
          .get(`/api/v1/events/${event.id}/messages`)
          .send()
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it('should only return sent messages, not automated event templates', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const { message } = await createSentMessageForEvent(event.id);
      // An automated event template lives in a different table and must not
      // surface here.
      await MessageTemplateFactory.create({
        event: { connect: { id: event.id } },
        trigger: 'registration_confirmed',
      });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/messages`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toHaveLength(1);
      expect(body.data[0]).toHaveProperty('id', message.id);
      expect(body.data[0]).toHaveProperty('recipients');
      expect(body.data[0].recipients).toHaveLength(1);
    });

    it('should collapse multiple deliveries for the same registration into one recipient', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const message = await MessageFactory.create({
        event: { connect: { id: event.id } },
      });
      const registration = await RegistrationFactory.create({
        event: { connect: { id: event.id } },
      });
      // Two delivery rows (e.g. one per email address) for the same
      // registration must surface as a single recipient.
      await MessageDeliveryFactory.create({
        message: { connect: { id: message.id } },
        registration: { connect: { id: registration.id } },
        to: 'first@example.com',
      });
      await MessageDeliveryFactory.create({
        message: { connect: { id: message.id } },
        registration: { connect: { id: registration.id } },
        to: 'second@example.com',
      });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/messages`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data).toHaveLength(1);
      expect(body.data[0].recipients).toHaveLength(1);
      expect(body.data[0].recipients[0]).toHaveProperty(
        'registrationId',
        registration.id,
      );
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const { event, accessToken } = await createEventWithDifferentManager();

      await request()
        .get(`/api/v1/events/${event.id}/messages`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();

      await request()
        .get(`/api/v1/events/${event.id}/messages`)
        .send()
        .expect(401);
    });
  });

  describe('GET /api/v1/events/:eventId/messages/:messageId/', () => {
    it('should respond with `200` status code', async () => {
      const { event, user, accessToken } = await crateEventWithManager();
      const { message } = await createMessageForEvent(event.id, user.id);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/messages/${message.id}`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(200);

      assertMessageResource(body.data, message, user);
    });

    it('should respond with `404` status code when message does not exist', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const messageId = ulid();

      await request()
        .get(`/api/v1/events/${event.id}/messages/${messageId}`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(404);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const { event, accessToken } = await createEventWithDifferentManager();
      const { message } = await createMessageForEvent(event.id);

      await request()
        .get(`/api/v1/events/${event.id}/messages/${message.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const { message } = await createMessageForEvent(event.id);

      await request()
        .get(`/api/v1/events/${event.id}/messages/${message.id}`)
        .send()
        .expect(401);
    });
  });

  describe('DELETE /api/v1/events/:eventId/messages/:messageId/', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 204 },
      { role: 'COORDINATOR', expectedStatus: 204 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } = await crateEventWithManager(
          undefined,
          role,
        );
        const { message } = await createSentMessageForEvent(event.id);

        await request()
          .delete(`/api/v1/events/${event.id}/messages/${message.id}`)
          .auth(accessToken, { type: 'bearer' })
          .send()
          .expect(expectedStatus);
      },
    );

    it('should delete the sent message', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const { message } = await createSentMessageForEvent(event.id);

      await request()
        .delete(`/api/v1/events/${event.id}/messages/${message.id}`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(204);

      const deleted = await prisma.message.findUnique({
        where: { id: message.id },
      });
      expect(deleted).toBeNull();
    });

    it('should respond with `404` status code when message does not exist', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const messageId = ulid();

      await request()
        .delete(`/api/v1/events/${event.id}/messages/${messageId}`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(404);
    });

    it('should respond with `404` status code for an automated event template', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const eventTemplate = await MessageTemplateFactory.create({
        event: { connect: { id: event.id } },
        trigger: 'registration_confirmed',
      });

      await request()
        .delete(`/api/v1/events/${event.id}/messages/${eventTemplate.id}`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(404);

      // The event template must remain untouched.
      const stillThere = await prisma.messageTemplate.findUnique({
        where: { id: eventTemplate.id },
      });
      expect(stillThere).not.toBeNull();
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const { event, accessToken } = await createEventWithDifferentManager();
      const { message } = await createSentMessageForEvent(event.id);

      await request()
        .delete(`/api/v1/events/${event.id}/messages/${message.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const { message } = await createSentMessageForEvent(event.id);

      await request()
        .delete(`/api/v1/events/${event.id}/messages/${message.id}`)
        .send()
        .expect(401);
    });
  });

  describe('POST /api/v1/events/:eventId/messages/:messageId/attachments/', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 201 },
      { role: 'COORDINATOR', expectedStatus: 201 },
      { role: 'COUNSELOR', expectedStatus: 403 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` status code when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } = await crateEventWithManager(
          undefined,
          role,
        );
        const { message } = await createSentMessageForEvent(event.id);

        await request()
          .post(`/api/v1/events/${event.id}/messages/${message.id}/attachments`)
          .auth(accessToken, { type: 'bearer' })
          .send()
          .expect(expectedStatus);
      },
    );

    it('should duplicate the sent message attachments into session files', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const { message } = await createSentMessageForEvent(event.id);
      await FileFactory.create({
        message: { connect: { id: message.id } },
        name: crypto.randomUUID() + '.pdf',
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/messages/${message.id}/attachments`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(201);

      expect(body.data).toHaveLength(1);
    });

    it('should respond with `404` status code for an automated event template', async () => {
      const { event, accessToken } = await crateEventWithManager();
      const eventTemplate = await MessageTemplateFactory.create({
        event: { connect: { id: event.id } },
        trigger: 'registration_confirmed',
      });

      await request()
        .post(
          `/api/v1/events/${event.id}/messages/${eventTemplate.id}/attachments`,
        )
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(404);
    });

    it('should respond with `404` status code when message does not exist', async () => {
      const { event, accessToken } = await crateEventWithManager();

      await request()
        .post(`/api/v1/events/${event.id}/messages/${ulid()}/attachments`)
        .auth(accessToken, { type: 'bearer' })
        .send()
        .expect(404);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const { event, accessToken } = await createEventWithDifferentManager();
      const { message } = await createSentMessageForEvent(event.id);

      await request()
        .post(`/api/v1/events/${event.id}/messages/${message.id}/attachments`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const event = await EventFactory.create();
      const { message } = await createSentMessageForEvent(event.id);

      await request()
        .post(`/api/v1/events/${event.id}/messages/${message.id}/attachments`)
        .send()
        .expect(401);
    });
  });
});

describe('/api/v1/files/', () => {
  const createMessageWithFile = async () => {
    const { user, accessToken, event } = await crateEventWithManager();
    const { message } = await createMessageForEvent(event.id);

    const fileName = crypto.randomUUID() + '.pdf';
    await uploadFile('blank.pdf', fileName);

    const file = await FileFactory.create({
      message: { connect: { id: message.id } },
      name: fileName,
    });

    return { file, user, accessToken, event };
  };

  describe('GET /api/v1/files/:fileId', () => {
    it('should respond with `200` status code when user is event manager', async () => {
      const { file, accessToken } = await createMessageWithFile();

      await request()
        .get(`/api/v1/files/${file.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(200);
    });

    it('should respond with `403` status code when user is not event manager', async () => {
      const { file } = await createMessageWithFile();
      const accessToken = generateAccessToken(await UserFactory.create());

      await request()
        .get(`/api/v1/files/${file.id}`)
        .send()
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` status code when unauthenticated', async () => {
      const { file } = await createMessageWithFile();

      await request().get(`/api/v1/files/${file.id}`).send().expect(401);
    });

    it('should respond with `404` status code when file id does not exists', async () => {
      const fileId = ulid();

      await request().get(`/api/v1/files/${fileId}`).send().expect(404);
    });
  });
});
