import { describe, expect, it } from 'vitest';
import {
  ChoreFactory,
  EventFactory,
  EventManagerFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import { Event, Chore } from '#generated/prisma/client.js';
import { ulid } from 'ulidx';

describe('/api/v1/events/:eventId/chores', () => {
  const createEventWithManagerAndToken = async (role = 'DIRECTOR') => {
    const event = await EventFactory.create();
    const user = await UserFactory.create();
    const manager = await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
    });
    const accessToken = generateAccessToken(user);

    return { event, user, manager, accessToken };
  };

  const createChoreForEvent = async (
    event: Event,
    data?: Partial<Parameters<typeof ChoreFactory.create>[0]>,
  ): Promise<Chore> => {
    return ChoreFactory.create({
      event: { connect: { id: event.id } },
      ...data,
    });
  };

  const createSlottedAssignment = async (event: Event, chore: Chore) => {
    const slot = await prisma.choreSlot.create({
      data: { choreId: chore.id, name: { default: 'Lunch' } },
    });
    return prisma.choreAssignment.create({
      data: {
        eventId: event.id,
        choreId: chore.id,
        slotId: slot.id,
        rotationUnit: 'PERSON',
        date: new Date('2026-08-31'),
      },
    });
  };

  describe('GET /api/v1/events/:eventId/chores', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 200 },
      { role: 'VIEWER', expectedStatus: 200 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        await createChoreForEvent(event);

        const response = await request()
          .get(`/api/v1/events/${event.id}/chores`)
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        expect(response.body.data).toHaveLength(1);
        expect(response.body.data[0]).toHaveProperty('id');
        expect(response.body.data[0]).toHaveProperty('name');
        expect(response.body.data[0]).toHaveProperty('sortOrder');
        expect(response.body.data[0]).toHaveProperty('defaultCount');
        expect(response.body.data[0]).toHaveProperty('eligibility');
        expect(response.body.data[0]).toHaveProperty('effort');
        expect(response.body.data[0]).toHaveProperty('supervisorCount');
        expect(response.body.data[0]).toHaveProperty('balanceGroups');
        expect(response.body.data[0]).toHaveProperty('slots');
      },
    );

    it('should only return chores belonging to the requested event', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const otherEvent = await EventFactory.create();

      await createChoreForEvent(event);
      await createChoreForEvent(otherEvent);

      const response = await request()
        .get(`/api/v1/events/${event.id}/chores`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(response.body.data).toHaveLength(1);
    });

    it('should respond with `403` when user is not a event manager', async () => {
      const event = await EventFactory.create();
      const accessToken = generateAccessToken(await UserFactory.create());

      await request()
        .get(`/api/v1/events/${event.id}/chores`)
        .auth(accessToken, { type: 'bearer' })
        .expect(403);
    });

    it('should respond with `401` when unauthenticated', async () => {
      const event = await EventFactory.create();

      await request().get(`/api/v1/events/${event.id}/chores`).expect(401);
    });
  });

  describe('GET /api/v1/events/:eventId/chores/:choreId', () => {
    it('should return the chore', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body).toHaveProperty('data.id', chore.id);
    });

    it('should respond with `404` when the chore does not exist', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      await request()
        .get(`/api/v1/events/${event.id}/chores/${ulid()}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });

    it('should respond with `404` when the chore belongs to a different event', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const otherEvent = await EventFactory.create();
      const chore = await createChoreForEvent(otherEvent);

      await request()
        .get(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('POST /api/v1/events/:eventId/chores', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 201 },
      { role: 'COORDINATOR', expectedStatus: 201 },
      { role: 'COUNSELOR', expectedStatus: 201 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);

        await request()
          .post(`/api/v1/events/${event.id}/chores`)
          .send({ name: 'Kitchen' })
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        const count = await prisma.chore.count();
        expect(count).toBe(expectedStatus === 201 ? 1 : 0);
      },
    );

    it('should default to a normal-effort participant duty without supervisors', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({ name: 'Kitchen' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data).toMatchObject({
        eligibility: 'PARTICIPANTS',
        effort: 'NORMAL',
        supervisorCount: 0,
        defaultRotationUnit: 'PERSON',
        balanceGroups: false,
        slots: [],
      });
    });

    it('should create a chore with explicit settings and slots', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({
          name: 'Kitchen',
          eligibility: 'STAFF',
          effort: 'HEAVY',
          supervisorCount: 1,
          defaultRotationUnit: 'ROOM',
          balanceGroups: true,
          slots: [
            { name: 'Breakfast', headcount: 2, effort: 'LIGHT' },
            { name: 'Dinner' },
          ],
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body.data).toMatchObject({
        eligibility: 'STAFF',
        effort: 'HEAVY',
        supervisorCount: 1,
        defaultRotationUnit: 'ROOM',
        balanceGroups: true,
      });
      expect(body.data.slots).toMatchObject([
        {
          name: { default: 'Breakfast' },
          headcount: 2,
          effort: 'LIGHT',
          sortOrder: 0,
        },
        { name: { default: 'Dinner' }, headcount: null, sortOrder: 1 },
      ]);
    });

    it('should accept a translated name', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const name = { en: 'Kitchen', de: 'Küche' };

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({ name })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body).toHaveProperty('data.name', name);
    });

    it('should default defaultCount to null', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({ name: 'Kitchen' })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body).toHaveProperty('data.defaultCount', null);
    });

    it('should create a chore with a defaultCount', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({ name: 'Kitchen', defaultCount: 3 })
        .auth(accessToken, { type: 'bearer' })
        .expect(201);

      expect(body).toHaveProperty('data.defaultCount', 3);
    });

    it.each([
      { label: 'name is missing', data: {} },
      { label: 'name is empty', data: { name: '' } },
      {
        label: 'defaultCount is zero',
        data: { name: 'Kitchen', defaultCount: 0 },
      },
      {
        label: 'defaultCount is negative',
        data: { name: 'Kitchen', defaultCount: -1 },
      },
      {
        label: 'eligibility is invalid',
        data: { name: 'Kitchen', eligibility: 'MANAGERS' },
      },
    ])('should respond with `400` when $label', async ({ data }) => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send(data)
        .auth(accessToken, { type: 'bearer' })
        .expect(400);
    });

    it('should respond with `401` when unauthenticated', async () => {
      const event = await EventFactory.create();

      await request()
        .post(`/api/v1/events/${event.id}/chores`)
        .send({ name: 'Kitchen' })
        .expect(401);
    });
  });

  describe('PATCH /api/v1/events/:eventId/chores/:choreId', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 200 },
      { role: 'COORDINATOR', expectedStatus: 200 },
      { role: 'COUNSELOR', expectedStatus: 200 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const chore = await createChoreForEvent(event);

        await request()
          .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
          .send({ name: 'Updated' })
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);
      },
    );

    it('should update the name, sortOrder, eligibility and balanceGroups', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event, {
        eligibility: 'PARTICIPANTS',
        balanceGroups: false,
      });

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({
          name: 'Dishwashing',
          sortOrder: 2,
          eligibility: 'EVERYONE',
          balanceGroups: true,
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body).toHaveProperty('data.name.default', 'Dishwashing');
      expect(body).toHaveProperty('data.sortOrder', 2);
      expect(body).toHaveProperty('data.eligibility', 'EVERYONE');
      expect(body).toHaveProperty('data.balanceGroups', true);
    });

    it('should update, reorder, add and remove slots', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);
      const lunch = await prisma.choreSlot.create({
        data: { choreId: chore.id, name: { default: 'Lunch' }, sortOrder: 0 },
      });
      await prisma.choreSlot.create({
        data: { choreId: chore.id, name: { default: 'Snack' }, sortOrder: 1 },
      });

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({
          slots: [
            { name: 'Breakfast' },
            { id: lunch.id, name: 'Lunch', headcount: 4 },
          ],
        })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body.data.slots).toMatchObject([
        { name: { default: 'Breakfast' }, sortOrder: 0 },
        {
          id: lunch.id,
          name: { default: 'Lunch' },
          headcount: 4,
          sortOrder: 1,
        },
      ]);
    });

    it('should respond with `409` when removing a slot that duties still use', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);
      const slot = await prisma.choreSlot.create({
        data: { choreId: chore.id, name: { default: 'Lunch' } },
      });
      await prisma.choreAssignment.create({
        data: {
          eventId: event.id,
          choreId: chore.id,
          slotId: slot.id,
          rotationUnit: 'PERSON',
          date: new Date('2026-09-01'),
        },
      });

      await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({ slots: [] })
        .auth(accessToken, { type: 'bearer' })
        .expect(409);

      expect(await prisma.choreSlot.count()).toBe(1);
    });

    it('should update the defaultCount', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({ defaultCount: 4 })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body).toHaveProperty('data.defaultCount', 4);
    });

    it('should clear the defaultCount when set to null', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event, { defaultCount: 4 });

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({ defaultCount: null })
        .auth(accessToken, { type: 'bearer' })
        .expect(200);

      expect(body).toHaveProperty('data.defaultCount', null);
    });

    it('should respond with `404` when the chore does not exist', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      await request()
        .patch(`/api/v1/events/${event.id}/chores/${ulid()}`)
        .send({ name: 'Updated' })
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });

    it('should respond with `404` when the chore belongs to a different event', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const otherEvent = await EventFactory.create();
      const chore = await createChoreForEvent(otherEvent);

      await request()
        .patch(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .send({ name: 'Updated' })
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });

  describe('DELETE /api/v1/events/:eventId/chores/:choreId', () => {
    it.each([
      { role: 'DIRECTOR', expectedStatus: 204 },
      { role: 'COORDINATOR', expectedStatus: 204 },
      { role: 'COUNSELOR', expectedStatus: 204 },
      { role: 'VIEWER', expectedStatus: 403 },
    ])(
      'should respond with `$expectedStatus` when user is $role',
      async ({ role, expectedStatus }) => {
        const { event, accessToken } =
          await createEventWithManagerAndToken(role);
        const chore = await createChoreForEvent(event);

        await request()
          .delete(`/api/v1/events/${event.id}/chores/${chore.id}`)
          .auth(accessToken, { type: 'bearer' })
          .expect(expectedStatus);

        const count = await prisma.chore.count();
        expect(count).toBe(expectedStatus === 204 ? 0 : 1);
      },
    );

    it('should cascade-delete its assignments', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);
      await prisma.choreAssignment.create({
        data: {
          eventId: event.id,
          choreId: chore.id,
          rotationUnit: 'PERSON',
          date: new Date('2026-08-31'),
        },
      });

      await request()
        .delete(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      const count = await prisma.choreAssignment.count();
      expect(count).toBe(0);
    });

    it('should cascade-delete its slots and the assignments using them', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);
      await createSlottedAssignment(event, chore);

      await request()
        .delete(`/api/v1/events/${event.id}/chores/${chore.id}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(204);

      expect(await prisma.choreSlot.count()).toBe(0);
      expect(await prisma.choreAssignment.count()).toBe(0);
    });

    it('should not block deleting the event when assignments use slots', async () => {
      const { event } = await createEventWithManagerAndToken();
      const chore = await createChoreForEvent(event);
      await createSlottedAssignment(event, chore);

      await prisma.event.delete({ where: { id: event.id } });

      expect(await prisma.choreSlot.count()).toBe(0);
      expect(await prisma.choreAssignment.count()).toBe(0);
    });

    it('should respond with `404` when the chore does not exist', async () => {
      const { event, accessToken } = await createEventWithManagerAndToken();

      await request()
        .delete(`/api/v1/events/${event.id}/chores/${ulid()}`)
        .auth(accessToken, { type: 'bearer' })
        .expect(404);
    });
  });
});
