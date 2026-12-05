import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  EventFactory,
  EventManagerFactory,
  FileFactory,
  UserFactory,
} from '../../../prisma/factories/index.js';
import { request } from '../utils/request.js';
import prisma from '../utils/prisma.js';
import { generateAccessToken } from './utils/token.js';
import { uploadFile } from './utils/file.js';
import type { Event } from '#generated/prisma/client.js';

describe('finances', () => {
  const addManager = async (
    event: Event,
    role: string,
    { expired = false } = {},
  ) => {
    const user = await UserFactory.create();
    await EventManagerFactory.create({
      event: { connect: { id: event.id } },
      user: { connect: { id: user.id } },
      role,
      ...(expired && { expiresAt: new Date(Date.now() - 60_000) }),
    });

    return { user, token: generateAccessToken(user) };
  };

  const setup = async (role = 'DIRECTOR') => {
    const event = await EventFactory.create();
    const { user, token } = await addManager(event, role);

    return { event, user, token };
  };

  const expense = (data: Record<string, unknown> = {}) => ({
    amount: 4780,
    date: '2026-07-27',
    description: 'Ice cream',
    ...data,
  });

  const createExpense = async (
    event: Event,
    token: string,
    data: Record<string, unknown> = {},
  ) => {
    const { body } = await request()
      .post(`/api/v1/events/${event.id}/expenses`)
      .send(expense(data))
      .auth(token, { type: 'bearer' })
      .expect(201);

    return body.data as { id: string; receiptNumber: number };
  };

  // A PDF linked straight to its expense or payout, stored unless told not to.
  const attachFile = async (
    owner: { expenseId: string } | { payoutId: string },
    stored = true,
  ) => {
    const file = await FileFactory.create(
      'expenseId' in owner
        ? { expense: { connect: { id: owner.expenseId } } }
        : { payout: { connect: { id: owner.payoutId } } },
    );
    if (stored) {
      await uploadFile('blank.pdf', file.name);
    }

    return file;
  };

  describe('receipt numbers', () => {
    it('counts up per event and never reuses a deleted number', async () => {
      const { event, token } = await setup();
      const other = await setup();

      const first = await createExpense(event, token);
      const second = await createExpense(event, token);
      await createExpense(other.event, other.token);

      await request()
        .delete(`/api/v1/events/${event.id}/expenses/${second.id}`)
        .auth(token, { type: 'bearer' })
        .expect(204);

      const third = await createExpense(event, token);

      expect([first, second, third].map((e) => e.receiptNumber)).toEqual([
        1, 2, 3,
      ]);
    });

    it('does not change the event when handing out a number', async () => {
      const { event, token } = await setup();

      await createExpense(event, token);

      const after = await prisma.event.findUniqueOrThrow({
        where: { id: event.id },
      });
      expect(after.updatedAt).toEqual(event.updatedAt);
      const finance = await prisma.eventFinance.findUniqueOrThrow({
        where: { eventId: event.id },
      });
      expect(finance.lastReceiptNumber).toBe(1);
    });
  });

  describe('expenses', () => {
    it.each([
      { role: 'DIRECTOR', status: 201 },
      { role: 'COORDINATOR', status: 201 },
      { role: 'TREASURER', status: 201 },
      { role: 'COUNSELOR', status: 201 },
      { role: 'VIEWER', status: 403 },
    ])('lets $role record an expense: $status', async ({ role, status }) => {
      const { event, token } = await setup(role);

      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense())
        .auth(token, { type: 'bearer' })
        .expect(status);
    });

    it('snapshots a manager payer and refuses someone outside the event', async () => {
      const { event, user, token } = await setup();
      const stranger = await UserFactory.create();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ paidByUserId: user.id, paidByName: 'ignored' }))
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(body.data.paidByName).toBe(user.name);

      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ paidByUserId: stranger.id }))
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it('keeps a free-text payer and treats no payer as event funds', async () => {
      const { event, token } = await setup();

      const club = await createExpense(event, token, { paidByName: ' Club ' });
      const funds = await createExpense(event, token);

      const rows = await prisma.expense.findMany({
        where: { id: { in: [club.id, funds.id] } },
        orderBy: { receiptNumber: 'asc' },
      });
      expect(rows.map((r) => [r.paidByUserId, r.paidByName])).toEqual([
        [null, 'Club'],
        [null, null],
      ]);
    });

    it('files a typed name under the person it already is', async () => {
      const { event, user, token } = await setup();
      await prisma.user.update({
        where: { id: user.id },
        data: { name: 'Anna Berg' },
      });

      const manager = await createExpense(event, token, {
        paidByName: 'anna  berg',
      });
      const first = await createExpense(event, token, { paidByName: 'Tomasz' });
      const again = await createExpense(event, token, {
        paidByName: ' TOMASZ',
      });

      const rows = await prisma.expense.findMany({
        where: { id: { in: [manager.id, first.id, again.id] } },
        orderBy: { receiptNumber: 'asc' },
      });
      expect(rows.map((r) => [r.paidByUserId, r.paidByName])).toEqual([
        [user.id, 'Anna Berg'],
        [null, 'Tomasz'],
        [null, 'Tomasz'],
      ]);
    });

    it('files a typed name under one fixed spelling of older ones', async () => {
      const { event, token } = await setup();
      // Spellings from before names were matched, written directly.
      for (const [receiptNumber, paidByName] of [
        [901, 'tomasz'],
        [902, 'Tomasz'],
        [903, 'tomasz'],
      ] as const) {
        await prisma.expense.create({
          data: {
            eventId: event.id,
            receiptNumber,
            amount: 100,
            description: 'Older',
            paidByName,
          },
        });
      }

      const created = await createExpense(event, token, {
        paidByName: 'TOMASZ',
      });

      const row = await prisma.expense.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(row.paidByName).toBe('Tomasz');

      // Both stay offered: balances keep them apart.
      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/parties`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data.names).toEqual(['tomasz', 'Tomasz']);
    });

    it('leaves a typed name alone when two managers share it', async () => {
      const { event, user, token } = await setup();
      const { user: other } = await addManager(event, 'COUNSELOR');
      await prisma.user.updateMany({
        where: { id: { in: [user.id, other.id] } },
        data: { name: 'Anna' },
      });

      const created = await createExpense(event, token, { paidByName: 'Anna' });

      const row = await prisma.expense.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect([row.paidByUserId, row.paidByName]).toEqual([null, 'Anna']);
    });

    it('keeps who was paid, and clears it when left blank', async () => {
      const { event, token } = await setup();
      const created = await createExpense(event, token, {
        vendor: '  Bäckerei Schulz ',
      });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/expenses/${created.id}`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data.vendor).toBe('Bäckerei Schulz');

      const { body: cleared } = await request()
        .patch(`/api/v1/events/${event.id}/expenses/${created.id}`)
        .send({ vendor: '' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(cleared.data.vendor).toBeNull();
    });

    it('takes an expense whose receipt is still to come', async () => {
      const { event, token } = await setup();

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ date: null }))
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(body.data.date).toBeNull();

      const { body: summary } = await request()
        .get(`/api/v1/events/${event.id}/finances/summary`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(summary.data.receiptsPending).toEqual([body.data.receiptNumber]);
      // Still counted: the amount is expected all the same.
      expect(summary.data.total).toBe(4780);

      const { body: dated } = await request()
        .patch(`/api/v1/events/${event.id}/expenses/${body.data.id}`)
        .send({ date: '2026-07-30' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(dated.data.date).toBe('2026-07-30');

      // And back: the receipt turned out not to be the right one.
      const { body: cleared } = await request()
        .patch(`/api/v1/events/${event.id}/expenses/${body.data.id}`)
        .send({ date: null })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(cleared.data.date).toBeNull();
    });

    it('requires the original amount and currency together', async () => {
      const { event, token } = await setup();

      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ originalAmount: 20000 }))
        .auth(token, { type: 'bearer' })
        .expect(400);

      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ originalAmount: 20000, originalCurrency: 'PLN' }))
        .auth(token, { type: 'bearer' })
        .expect(201);
    });

    it('attaches several receipt files and syncs them on update', async () => {
      const { event, token } = await setup();
      const sessionId = crypto.randomUUID();
      const [a, b] = await Promise.all([
        FileFactory.create({ field: sessionId }),
        FileFactory.create({ field: sessionId }),
      ]);

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ fileIds: [a.id, b.id] }))
        .setSessionId(sessionId)
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(body.data.files).toHaveLength(2);

      const { body: updated } = await request()
        .patch(`/api/v1/events/${event.id}/expenses/${body.data.id}`)
        .send({ fileIds: [a.id] })
        .setSessionId(sessionId)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(updated.data.files.map((f: { id: string }) => f.id)).toEqual([
        a.id,
      ]);
    });

    it('writes the audit log', async () => {
      const { event, token } = await setup();

      const created = await createExpense(event, token);

      const entries = await prisma.auditLog.findMany({
        where: { entityType: 'expense', entityId: created.id },
      });
      expect(entries).toHaveLength(1);
      expect(entries[0]?.details).toMatchObject({
        context: { receiptNumber: 1, amount: 4780 },
      });
    });

    it('keeps the payer of a manager who left when sent back unchanged', async () => {
      const { event, token } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');
      const created = await createExpense(event, token, {
        paidByUserId: counselor.user.id,
      });
      await prisma.eventManager.deleteMany({
        where: { eventId: event.id, userId: counselor.user.id },
      });

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/expenses/${created.id}`)
        .send({ paidByUserId: counselor.user.id, amount: 5000 })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data.paidByName).toBe(counselor.user.name);

      const stranger = await UserFactory.create();
      await request()
        .patch(`/api/v1/events/${event.id}/expenses/${created.id}`)
        .send({ paidByUserId: stranger.id })
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it('re-matches a typed payer only when the name changes', async () => {
      const { event, token } = await setup();
      const created = await createExpense(event, token, { paidByName: 'Anna' });
      // A manager named like the typed payer joins afterwards.
      const anna = await addManager(event, 'COUNSELOR');
      await prisma.user.update({
        where: { id: anna.user.id },
        data: { name: 'Anna' },
      });
      const path = `/api/v1/events/${event.id}/expenses/${created.id}`;
      const payer = async () => {
        const row = await prisma.expense.findUniqueOrThrow({
          where: { id: created.id },
        });
        return [row.paidByUserId, row.paidByName];
      };

      await request()
        .patch(path)
        .send({ paidByName: 'Anna' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(await payer()).toEqual([null, 'Anna']);

      await request()
        .patch(path)
        .send({ paidByName: 'anna' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(await payer()).toEqual([anna.user.id, 'Anna']);
    });

    it('shows a receipt file to whoever may see its expense', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');
      const other = await addManager(event, 'COUNSELOR');
      const viewer = await addManager(event, 'VIEWER');
      const own = await createExpense(event, counselor.token);
      const file = await attachFile({ expenseId: own.id });

      for (const [token, status] of [
        [director, 200],
        [counselor.token, 200],
        [other.token, 403],
        [viewer.token, 403],
      ] as const) {
        await request()
          .get(`/api/v1/files/${file.id}`)
          .auth(token, { type: 'bearer' })
          .expect(status);
      }
    });
  });

  describe('own expenses', () => {
    it('shows a counselor only what they recorded or paid', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');

      const own = await createExpense(event, counselor.token);
      const paidForThem = await createExpense(event, director, {
        paidByUserId: counselor.user.id,
      });
      const others = await createExpense(event, director);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/expenses?view=own`)
        .auth(counselor.token, { type: 'bearer' })
        .expect(200);
      expect(body.data.map((e: { id: string }) => e.id)).toEqual([
        own.id,
        paidForThem.id,
      ]);

      await request()
        .get(`/api/v1/events/${event.id}/expenses/${others.id}`)
        .auth(counselor.token, { type: 'bearer' })
        .expect(403);
    });

    it('refuses a counselor every list with view=all', async () => {
      const { event } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');

      for (const path of ['expenses', 'payouts', 'finances/balances']) {
        await request()
          .get(`/api/v1/events/${event.id}/${path}?view=all`)
          .auth(counselor.token, { type: 'bearer' })
          .expect(403);
      }
    });

    it('lists only own records when no view is requested', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');

      const mine = await createExpense(event, director);
      await createExpense(event, counselor.token);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/expenses`)
        .auth(director, { type: 'bearer' })
        .expect(200);
      expect(body.data.map((e: { id: string }) => e.id)).toEqual([mine.id]);
    });

    it('flags which records the requester owns', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');

      const own = await createExpense(event, counselor.token);
      await createExpense(event, director);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/expenses?view=all`)
        .auth(director, { type: 'bearer' })
        .expect(200);
      const owned = Object.fromEntries(
        body.data.map((e: { id: string; owned: boolean }) => [e.id, e.owned]),
      );
      expect(Object.values(owned).filter(Boolean)).toHaveLength(1);
      expect(owned[own.id]).toBe(false);
    });

    it('lets a counselor edit and delete only their own', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');

      const own = await createExpense(event, counselor.token);
      const others = await createExpense(event, director);

      await request()
        .patch(`/api/v1/events/${event.id}/expenses/${own.id}`)
        .send({ amount: 5000 })
        .auth(counselor.token, { type: 'bearer' })
        .expect(200);
      await request()
        .patch(`/api/v1/events/${event.id}/expenses/${others.id}`)
        .send({ amount: 5000 })
        .auth(counselor.token, { type: 'bearer' })
        .expect(403);
      await request()
        .delete(`/api/v1/events/${event.id}/expenses/${own.id}`)
        .auth(counselor.token, { type: 'bearer' })
        .expect(204);
    });

    it('shows a counselor only their own balance', async () => {
      const { event, token: director } = await setup();
      const counselor = await addManager(event, 'COUNSELOR');
      const other = await addManager(event, 'COUNSELOR');

      await createExpense(event, director, { paidByUserId: counselor.user.id });
      await createExpense(event, director, { paidByUserId: other.user.id });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/balances?view=own`)
        .auth(counselor.token, { type: 'bearer' })
        .expect(200);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].userId).toBe(counselor.user.id);

      await request()
        .get(`/api/v1/events/${event.id}/finances/summary`)
        .auth(counselor.token, { type: 'bearer' })
        .expect(403);
    });
  });

  describe('categories', () => {
    const createCategory = async (
      event: Event,
      token: string,
      data: Record<string, unknown>,
      status = 201,
    ) => {
      const { body } = await request()
        .post(`/api/v1/events/${event.id}/finance-categories`)
        .send(data)
        .auth(token, { type: 'bearer' })
        .expect(status);

      return body.data as { id: string; kind: string };
    };

    it('stores optional translated captions and preserves them on unrelated updates', async () => {
      const { event, token } = await setup();
      for (const kind of ['EXPENSE', 'INCOME']) {
        const caption = {
          en: 'Meals and groceries',
          de: 'Essen und Lebensmittel',
        };
        const { body: created } = await request()
          .post(`/api/v1/events/${event.id}/finance-categories`)
          .send({ kind, name: 'Food', caption })
          .auth(token, { type: 'bearer' })
          .expect(201);
        expect(created.data.caption).toEqual(caption);
        const url = `/api/v1/events/${event.id}/finance-categories/${created.data.id}`;
        const { body: renamed } = await request()
          .patch(url)
          .send({ name: 'Meals' })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(renamed.data.caption).toEqual(caption);
        const { body: cleared } = await request()
          .patch(url)
          .send({ caption: null })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(cleared.data.caption).toBeNull();
      }
    });

    it('lets only directors and treasurers configure them', async () => {
      for (const [role, status] of [
        ['DIRECTOR', 201],
        ['TREASURER', 201],
        ['COORDINATOR', 403],
        ['COUNSELOR', 403],
      ] as const) {
        const { event, token } = await setup(role);
        await createCategory(event, token, { name: 'Food' }, status);
      }
    });

    it('groups one level deep and files expenses under leaves only', async () => {
      const { event, token } = await setup();
      const group = await createCategory(event, token, { name: 'Eligible' });
      const food = await createCategory(event, token, {
        name: 'Food',
        parentId: group.id,
      });

      await createCategory(
        event,
        token,
        { name: 'Snacks', parentId: food.id },
        400,
      );
      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ categoryId: group.id }))
        .auth(token, { type: 'bearer' })
        .expect(400);
      await createExpense(event, token, { categoryId: food.id });
    });

    it('checks a category changed on update', async () => {
      const { event, token } = await setup();
      const group = await createCategory(event, token, { name: 'Eligible' });
      const food = await createCategory(event, token, {
        name: 'Food',
        parentId: group.id,
      });
      const created = await createExpense(event, token);
      const path = `/api/v1/events/${event.id}/expenses/${created.id}`;

      await request()
        .patch(path)
        .send({ categoryId: group.id })
        .auth(token, { type: 'bearer' })
        .expect(400);
      const { body } = await request()
        .patch(path)
        .send({ categoryId: food.id })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data.categoryId).toBe(food.id);
    });

    it('keeps expense and income categories apart', async () => {
      const { event, token } = await setup();
      const created = await createCategory(event, token, { name: 'Food' });
      const grants = await createCategory(event, token, {
        name: 'Grants',
        kind: 'INCOME',
      });
      expect(grants.kind).toBe('INCOME');

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finance-categories`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      // The expense list by default; income ones only when asked for.
      expect(
        (body.data as { id: string; kind: string }[]).map((c) => [
          c.id,
          c.kind,
        ]),
      ).toEqual([[created.id, 'EXPENSE']]);
      const { body: income } = await request()
        .get(`/api/v1/events/${event.id}/finance-categories?kind=INCOME`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(income.data.map((c: { id: string }) => c.id)).toEqual([grants.id]);

      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ categoryId: grants.id }))
        .auth(token, { type: 'bearer' })
        .expect(400);
      await createCategory(
        event,
        token,
        { name: 'Snacks', parentId: grants.id },
        400,
      );
      await request()
        .put(`/api/v1/events/${event.id}/finance-categories/order`)
        .send({ items: [{ id: created.id, parentId: grants.id, position: 0 }] })
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it('archives a used category instead of deleting it', async () => {
      const { event, token } = await setup();
      const food = await createCategory(event, token, { name: 'Food' });
      await createExpense(event, token, { categoryId: food.id });

      await request()
        .delete(`/api/v1/events/${event.id}/finance-categories/${food.id}`)
        .auth(token, { type: 'bearer' })
        .expect(409);
      await request()
        .patch(`/api/v1/events/${event.id}/finance-categories/${food.id}`)
        .send({ archived: true })
        .auth(token, { type: 'bearer' })
        .expect(200);
      await request()
        .post(`/api/v1/events/${event.id}/expenses`)
        .send(expense({ categoryId: food.id }))
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it('reorders and regroups in one request', async () => {
      const { event, token } = await setup();
      const group = await createCategory(event, token, { name: 'Group' });
      const travel = await createCategory(event, token, { name: 'Travel' });

      const { body } = await request()
        .put(`/api/v1/events/${event.id}/finance-categories/order`)
        .send({
          items: [
            { id: group.id, parentId: null, position: 0 },
            { id: travel.id, parentId: group.id, position: 0 },
          ],
        })
        .auth(token, { type: 'bearer' })
        .expect(200);

      const moved = body.data.find((c: { id: string }) => c.id === travel.id);
      expect(moved.parentId).toBe(group.id);
    });
  });

  describe('payouts and balances', () => {
    it('numbers payouts with the prefix and settles a balance', async () => {
      const { event, user, token } = await setup('TREASURER');

      await createExpense(event, token, {
        amount: 113345,
        paidByUserId: user.id,
      });
      const { body: payout } = await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({
          recipientUserId: user.id,
          direction: 'OUT',
          amount: 60000,
          paidOn: '2026-07-24',
        })
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(payout.data.label).toBe('P1');

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data).toEqual([
        expect.objectContaining({
          userId: user.id,
          paid: 113345,
          paidOut: 60000,
          balance: 53345,
        }),
      ]);
    });

    it('counts an unpaid invoice as a cost but in nobody’s balance', async () => {
      const { event, user, token } = await setup('TREASURER');
      const paid = await createExpense(event, token, {
        amount: 3000,
        paidByUserId: user.id,
      });
      const invoice = await createExpense(event, token, {
        amount: 9000,
        paidOn: null,
        paidByUserId: user.id,
      });

      const row = await prisma.expense.findUniqueOrThrow({
        where: { id: paid.id },
      });
      // Paid on the receipt date unless said otherwise.
      expect(row.paidOn).toBe('2026-07-27');

      const balances = async () =>
        (
          await request()
            .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
            .auth(token, { type: 'bearer' })
            .expect(200)
        ).body.data;
      expect(await balances()).toEqual([
        expect.objectContaining({ userId: user.id, paid: 3000 }),
      ]);

      const { body: summary } = await request()
        .get(`/api/v1/events/${event.id}/finances/summary`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(summary.data).toMatchObject({
        total: 12000,
        unpaid: 9000,
        receiptsUnpaid: [invoice.receiptNumber],
      });

      await request()
        .patch(`/api/v1/events/${event.id}/expenses/${invoice.id}`)
        .send({ paidOn: '2026-08-02' })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(await balances()).toEqual([
        expect.objectContaining({ userId: user.id, paid: 12000 }),
      ]);
    });

    it('links a typed name to a manager who joined later', async () => {
      const { event, token } = await setup('TREASURER');
      await createExpense(event, token, { amount: 5000, paidByName: 'Anna' });
      // Another spelling from before names were matched, written directly.
      await prisma.expense.create({
        data: {
          eventId: event.id,
          receiptNumber: 901,
          amount: 700,
          description: 'Older',
          paidOn: '2026-07-20',
          paidByName: 'anna',
        },
      });
      await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({
          recipientName: 'Anna',
          direction: 'OUT',
          amount: 2000,
          paidOn: '2026-07-24',
        })
        .auth(token, { type: 'bearer' })
        .expect(201);
      const { user: anna } = await addManager(event, 'COUNSELOR');
      await prisma.user.update({
        where: { id: anna.id },
        data: { name: 'Anna Berg' },
      });

      const { body: linked } = await request()
        .post(`/api/v1/events/${event.id}/finances/parties/link`)
        .send({ name: 'Anna', userId: anna.id })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(linked.data).toEqual({ expenses: 1, payouts: 1 });

      // Only the exact spelling moves; the account's name is snapshotted.
      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            userId: anna.id,
            name: 'Anna Berg',
            paid: 5000,
            paidOut: 2000,
          }),
          expect.objectContaining({ userId: null, name: 'anna', paid: 700 }),
        ]),
      );
      expect(
        await prisma.auditLog.count({
          where: { eventId: event.id, action: 'updated' },
        }),
      ).toBe(2);
    });

    it('files money under a manager whose access expired', async () => {
      const { event, token } = await setup('TREASURER');
      const { user: anna } = await addManager(event, 'COUNSELOR', {
        expired: true,
      });
      await prisma.user.update({
        where: { id: anna.id },
        data: { name: 'Anna Berg' },
      });

      // Picked by account, and a typed name matches the account too.
      await createExpense(event, token, {
        amount: 3000,
        paidByUserId: anna.id,
      });
      await createExpense(event, token, {
        amount: 1000,
        paidByName: 'anna berg',
      });
      await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({
          recipientUserId: anna.id,
          direction: 'OUT',
          amount: 4000,
          paidOn: '2026-08-10',
        })
        .auth(token, { type: 'bearer' })
        .expect(201);

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data).toEqual([
        expect.objectContaining({
          userId: anna.id,
          name: 'Anna Berg',
          paid: 4000,
          paidOut: 4000,
        }),
      ]);
    });

    it('links a typed name to a manager whose access expired', async () => {
      const { event, token } = await setup('TREASURER');
      // Written directly: typed before Anna had an account here.
      await prisma.expense.create({
        data: {
          eventId: event.id,
          receiptNumber: 901,
          amount: 700,
          description: 'Older',
          paidByName: 'Anna',
        },
      });
      const { user: anna } = await addManager(event, 'COUNSELOR', {
        expired: true,
      });

      const { body } = await request()
        .post(`/api/v1/events/${event.id}/finances/parties/link`)
        .send({ name: 'Anna', userId: anna.id })
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(body.data).toEqual({ expenses: 1, payouts: 0 });
    });

    it('links only to a manager, and only with full edit rights', async () => {
      const { event, token } = await setup('TREASURER');
      await createExpense(event, token, { paidByName: 'Anna' });
      const outsider = await UserFactory.create();
      const { user: counselor, token: counselorToken } = await addManager(
        event,
        'COUNSELOR',
      );

      await request()
        .post(`/api/v1/events/${event.id}/finances/parties/link`)
        .send({ name: 'Anna', userId: outsider.id })
        .auth(token, { type: 'bearer' })
        .expect(400);
      await request()
        .post(`/api/v1/events/${event.id}/finances/parties/link`)
        .send({ name: 'Anna', userId: counselor.id })
        .auth(counselorToken, { type: 'bearer' })
        .expect(403);
    });

    it('settles a balance only once the payout is paid', async () => {
      const { event, user, token } = await setup('TREASURER');
      await createExpense(event, token, {
        amount: 8865,
        paidByUserId: user.id,
      });

      const { body: payout } = await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({ recipientUserId: user.id, direction: 'OUT', amount: 8865 })
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(payout.data.paidOn).toBeNull();
      expect(payout.data.createdByName).toBe(user.name);

      const balances = async () =>
        (
          await request()
            .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
            .auth(token, { type: 'bearer' })
            .expect(200)
        ).body.data[0];

      expect(await balances()).toMatchObject({
        balance: 8865,
        toPay: 8865,
        open: 0,
      });

      await request()
        .patch(`/api/v1/events/${event.id}/payouts/${payout.data.id}`)
        .send({ paidOn: '2026-07-30' })
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(await balances()).toMatchObject({ balance: 0, toPay: 0 });
    });

    describe('signature', () => {
      const SIGNATURE = 'M10 20 L30 40 Q50 60 70 40';

      const createPayout = async (
        event: Event,
        token: string,
        recipientUserId: string,
      ) => {
        const { body } = await request()
          .post(`/api/v1/events/${event.id}/payouts`)
          .send({
            recipientUserId,
            direction: 'OUT',
            amount: 8865,
            paidOn: '2026-07-28',
          })
          .auth(token, { type: 'bearer' })
          .expect(201);
        return body.data as { id: string };
      };

      it('is signed on the treasurer’s device and by the recipient only', async () => {
        const { event, token } = await setup('TREASURER');
        const counselor = await addManager(event, 'COUNSELOR');
        const other = await addManager(event, 'COUNSELOR');
        const payout = await createPayout(event, token, counselor.user.id);
        const url = `/api/v1/events/${event.id}/payouts/${payout.id}/signature`;

        await request()
          .put(url)
          .send({ signature: SIGNATURE })
          .auth(other.token, { type: 'bearer' })
          .expect(403);

        const { body } = await request()
          .put(url)
          .send({ signature: SIGNATURE })
          .auth(counselor.token, { type: 'bearer' })
          .expect(200);
        expect(body.data.signature).toBe(SIGNATURE);
        expect(body.data.signedAt).not.toBeNull();

        // Signing again takes removing the signature first.
        const { body: again } = await request()
          .put(url)
          .send({ signature: SIGNATURE })
          .auth(token, { type: 'bearer' })
          .expect(409);
        expect(again.errorCode).toBe('PAYOUT_ALREADY_SIGNED');
        await request().delete(url).auth(token, { type: 'bearer' }).expect(200);
        await request()
          .put(url)
          .send({ signature: SIGNATURE })
          .auth(token, { type: 'bearer' })
          .expect(200);
      });

      it('is removed by the treasurer only', async () => {
        const { event, token } = await setup('TREASURER');
        const counselor = await addManager(event, 'COUNSELOR');
        const payout = await createPayout(event, token, counselor.user.id);
        const url = `/api/v1/events/${event.id}/payouts/${payout.id}/signature`;
        await request()
          .put(url)
          .send({ signature: SIGNATURE })
          .auth(counselor.token, { type: 'bearer' })
          .expect(200);

        await request()
          .delete(url)
          .auth(counselor.token, { type: 'bearer' })
          .expect(403);

        const { body } = await request()
          .delete(url)
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(body.data.signature).toBeNull();
        expect(body.data.signedAt).toBeNull();
      });

      it('refuses anything but path data', async () => {
        const { event, user, token } = await setup();
        const payout = await createPayout(event, token, user.id);

        await request()
          .put(`/api/v1/events/${event.id}/payouts/${payout.id}/signature`)
          .send({ signature: '<script>alert(1)</script>' })
          .auth(token, { type: 'bearer' })
          .expect(400);
      });

      it('stays on a note, but not on an outdated statement', async () => {
        const { event, user, token } = await setup();
        const expense = await createExpense(event, token, {
          paidByUserId: user.id,
        });
        const payout = await createPayout(event, token, user.id);
        const url = `/api/v1/events/${event.id}/payouts/${payout.id}`;

        const { body: noted } = await request()
          .patch(url)
          .send({ note: 'Cash' })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(noted.data.outdated).toBe(false);

        await request()
          .patch(`/api/v1/events/${event.id}/expenses/${expense.id}`)
          .send({ amount: 100 })
          .auth(token, { type: 'bearer' })
          .expect(200);

        const { body } = await request()
          .put(`${url}/signature`)
          .send({ signature: SIGNATURE })
          .auth(token, { type: 'bearer' })
          .expect(409);
        expect(body.errorCode).toBe('PAYOUT_STATEMENT_OUTDATED');
      });
    });

    describe('frozen statement', () => {
      const createPayout = async (
        event: Event,
        token: string,
        recipientUserId: string,
      ) => {
        const { body } = await request()
          .post(`/api/v1/events/${event.id}/payouts`)
          .set('Accept-Language', 'en-US')
          .send({ recipientUserId, direction: 'OUT', amount: 4780 })
          .auth(token, { type: 'bearer' })
          .expect(201);
        return body.data as {
          id: string;
          outdated: boolean;
          statementExpenseIds: string[];
          statement: {
            expenses: { number: string; amount: string }[];
            totals: { label: string; amount: string }[];
            declaration: string;
          };
        };
      };

      const fetchPayout = async (event: Event, token: string, id: string) => {
        const { body } = await request()
          .get(`/api/v1/events/${event.id}/payouts?view=all`)
          .auth(token, { type: 'bearer' })
          .expect(200);
        return (body.data as { id: string; outdated: boolean }[]).find(
          (p) => p.id === id,
        );
      };

      it('is written as text in the creator’s language', async () => {
        const { event, user, token } = await setup();
        const expense = await createExpense(event, token, {
          paidByUserId: user.id,
        });

        const payout = await createPayout(event, token, user.id);

        expect(payout.outdated).toBe(false);
        expect(payout.statementExpenseIds).toEqual([expense.id]);
        expect(payout.statement.expenses).toEqual([
          expect.objectContaining({ number: '#1', amount: '€47.80' }),
        ]);
        expect(payout.statement.totals.at(-1)).toEqual(
          expect.objectContaining({ label: 'Payout', amount: '−€47.80' }),
        );
        expect(payout.statement.declaration).toContain(
          'not claimed them anywhere else',
        );
      });

      it('goes outdated only when its figures change', async () => {
        const { event, user, token } = await setup();
        const expense = await createExpense(event, token, {
          paidByUserId: user.id,
        });
        const payout = await createPayout(event, token, user.id);

        // A later receipt belongs to a later statement.
        await createExpense(event, token, { paidByUserId: user.id });
        expect((await fetchPayout(event, token, payout.id))?.outdated).toBe(
          false,
        );

        await request()
          .patch(`/api/v1/events/${event.id}/expenses/${expense.id}`)
          .send({ description: 'Ice cream and drinks', date: '2026-07-21' })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect((await fetchPayout(event, token, payout.id))?.outdated).toBe(
          false,
        );

        await request()
          .patch(`/api/v1/events/${event.id}/expenses/${expense.id}`)
          .send({ amount: 999 })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect((await fetchPayout(event, token, payout.id))?.outdated).toBe(
          true,
        );
      });

      it('is regenerated in the current wording, unless paid or outdated', async () => {
        const { event, user, token } = await setup();
        const expense = await createExpense(event, token, {
          paidByUserId: user.id,
        });
        const payout = await createPayout(event, token, user.id);
        const regenerate = (id: string) =>
          request()
            .post(`/api/v1/events/${event.id}/payouts/${id}/regenerate`)
            .auth(token, { type: 'bearer' });
        const update = (url: string, data: object) =>
          request()
            .patch(`/api/v1/events/${event.id}/${url}`)
            .send(data)
            .auth(token, { type: 'bearer' })
            .expect(200);

        await update(`expenses/${expense.id}`, {
          description: 'Ice cream and drinks',
        });
        expect(await fetchPayout(event, token, payout.id)).toEqual(
          expect.objectContaining({
            outdated: false,
            statementChanges: [
              { number: '#1', description: 'Ice cream and drinks' },
            ],
          }),
        );

        const { body } = await regenerate(payout.id).expect(201);
        const successor = body.data as { id: string };
        expect(body.data).toEqual(
          expect.objectContaining({
            amount: 4780,
            statementChanges: [],
            statement: expect.objectContaining({
              expenses: [
                expect.objectContaining({
                  description: 'Ice cream and drinks',
                }),
              ],
            }),
          }),
        );
        expect(await fetchPayout(event, token, payout.id)).toBeUndefined();

        await update(`payouts/${successor.id}`, { paidOn: '2026-07-30' });
        await regenerate(successor.id).expect(409);

        await update(`payouts/${successor.id}`, { paidOn: null });
        await update(`expenses/${expense.id}`, { amount: 999 });
        await regenerate(successor.id).expect(409);
      });

      it('stays current when the recipient’s account is deleted', async () => {
        const { event, token } = await setup();
        const lena = await addManager(event, 'COUNSELOR');
        await createExpense(event, token, { paidByUserId: lena.user.id });
        // Renamed in between: the two records hold different snapshots.
        await prisma.user.update({
          where: { id: lena.user.id },
          data: { name: 'Lena Renamed' },
        });
        const payout = await createPayout(event, token, lena.user.id);

        const admin = await UserFactory.create({ role: 'ADMIN' });
        await request()
          .delete(`/api/v1/users/${lena.user.id}`)
          .auth(generateAccessToken(admin), { type: 'bearer' })
          .expect(204);

        expect((await fetchPayout(event, token, payout.id))?.outdated).toBe(
          false,
        );
        const { body } = await request()
          .get(`/api/v1/events/${event.id}/finances/balances?view=all`)
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(body.data).toEqual([
          expect.objectContaining({ userId: null, name: 'Lena Renamed' }),
        ]);
      });

      it('refuses changes to amount, direction and recipient', async () => {
        const { event, user, token } = await setup();
        const payout = await createPayout(event, token, user.id);
        const url = `/api/v1/events/${event.id}/payouts/${payout.id}`;

        for (const change of [
          { amount: 9000 },
          { direction: 'IN' },
          { recipientName: 'Tomasz' },
        ]) {
          await request()
            .patch(url)
            .send(change)
            .auth(token, { type: 'bearer' })
            .expect(400);
        }
        await request()
          .patch(url)
          .send({ paidOn: '2026-07-30', note: 'Transfer' })
          .auth(token, { type: 'bearer' })
          .expect(200);
      });

      it('takes a scan of the slip signed on paper', async () => {
        const { event, user, token } = await setup();
        const payout = await createPayout(event, token, user.id);
        const sessionId = crypto.randomUUID();
        const scan = await FileFactory.create({ field: sessionId });

        const { body } = await request()
          .patch(`/api/v1/events/${event.id}/payouts/${payout.id}`)
          .send({ fileIds: [scan.id] })
          .setSessionId(sessionId)
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(body.data.files.map((f: { id: string }) => f.id)).toEqual([
          scan.id,
        ]);

        // A further page is an update, not a second signing.
        const page = await FileFactory.create({ field: sessionId });
        await request()
          .patch(`/api/v1/events/${event.id}/payouts/${payout.id}`)
          .send({ fileIds: [scan.id, page.id] })
          .setSessionId(sessionId)
          .auth(token, { type: 'bearer' })
          .expect(200);

        // Removing the signature detaches the scans, so it can be signed anew.
        const { body: unsigned } = await request()
          .delete(`/api/v1/events/${event.id}/payouts/${payout.id}/signature`)
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(unsigned.data.files).toEqual([]);
        // Not even its uploader's session keeps the revoked slip.
        const detached = await prisma.file.findMany({
          where: { id: { in: [scan.id, page.id] } },
          select: { payoutId: true, field: true },
        });
        expect(detached).toEqual([
          { payoutId: null, field: null },
          { payoutId: null, field: null },
        ]);

        // Both are logged, the scans with them: the unsigned one is gone.
        const logs = await prisma.auditLog.findMany({
          where: { entityType: 'payout', entityId: payout.id },
        });
        expect(
          logs.map((log) => [
            log.action,
            (log.details as { values?: { scans?: number } } | null)?.values
              ?.scans,
          ]),
        ).toEqual(
          expect.arrayContaining([
            ['created', undefined],
            ['signed', 1],
            ['unsigned', 2],
          ]),
        );
        expect(logs.filter((log) => log.action === 'signed')).toHaveLength(1);
      });

      it('shows a scan to whoever may see its payout', async () => {
        const { event, token } = await setup('TREASURER');
        const recipient = await addManager(event, 'COUNSELOR');
        const other = await addManager(event, 'COUNSELOR');
        const payout = await createPayout(event, token, recipient.user.id);
        const scan = await attachFile({ payoutId: payout.id });

        for (const [requester, status] of [
          [token, 200],
          [recipient.token, 200],
          [other.token, 403],
        ] as const) {
          await request()
            .get(`/api/v1/files/${scan.id}`)
            .auth(requester, { type: 'bearer' })
            .expect(status);
        }
      });

      it('logs a scan replaced or removed in an edit as a signing', async () => {
        const { event, user, token } = await setup();
        const payout = await createPayout(event, token, user.id);
        const sessionId = crypto.randomUUID();
        const [first, second] = await Promise.all([
          FileFactory.create({ field: sessionId }),
          FileFactory.create({ field: sessionId }),
        ]);
        const url = `/api/v1/events/${event.id}/payouts/${payout.id}`;

        for (const fileIds of [[first.id], [second.id], []]) {
          await request()
            .patch(url)
            .send({ fileIds })
            .setSessionId(sessionId)
            .auth(token, { type: 'bearer' })
            .expect(200);
        }

        const logs = await prisma.auditLog.findMany({
          where: {
            entityType: 'payout',
            entityId: payout.id,
            action: { in: ['signed', 'unsigned'] },
          },
        });
        expect(logs.map((log) => log.action).sort()).toEqual([
          'signed',
          'signed',
          'unsigned',
        ]);
      });
    });

    describe('bank details', () => {
      const SIGNATURE = 'M10 20 L30 40 Q50 60 70 40';
      const BANK = {
        holder: 'Erika Musterfrau',
        iban: 'de89 3704 0044 0532 0130 00',
        bic: 'cobadeff',
      };

      const createPayout = async (
        event: Event,
        token: string,
        data: Record<string, unknown>,
      ) => {
        const { body } = await request()
          .post(`/api/v1/events/${event.id}/payouts`)
          .send({ direction: 'OUT', amount: 8865, ...data })
          .auth(token, { type: 'bearer' })
          .expect(201);
        return body.data as {
          id: string;
          bankAccount: unknown;
          bankAccountLocked: boolean;
        };
      };

      it('are optional, normalized and cleared with null', async () => {
        const { event, user, token } = await setup('TREASURER');
        const cash = await createPayout(event, token, {
          recipientUserId: user.id,
        });
        expect(cash.bankAccount).toBeNull();

        const payout = await createPayout(event, token, {
          recipientUserId: user.id,
          bankAccount: BANK,
        });
        expect(payout.bankAccount).toEqual({
          holder: 'Erika Musterfrau',
          iban: 'DE89370400440532013000',
          bic: 'COBADEFF',
        });
        expect(payout.bankAccountLocked).toBe(false);

        const { body } = await request()
          .patch(`/api/v1/events/${event.id}/payouts/${payout.id}`)
          .send({ bankAccount: null })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(body.data.bankAccount).toBeNull();
        expect(body.data.outdated).toBe(false);

        const entries = await prisma.auditLog.findMany({
          where: { entityId: payout.id, action: 'updated' },
        });
        expect(JSON.stringify(entries)).not.toContain('DE89');
        expect(entries[0]?.details).toMatchObject({
          changedFields: ['bankAccount'],
        });
      });

      it('refuses an invalid IBAN and money handed back', async () => {
        const { event, user, token } = await setup('TREASURER');

        await request()
          .post(`/api/v1/events/${event.id}/payouts`)
          .send({
            recipientUserId: user.id,
            direction: 'OUT',
            amount: 100,
            bankAccount: { ...BANK, iban: 'DE88370400440532013000' },
          })
          .auth(token, { type: 'bearer' })
          .expect(400);

        const { body } = await request()
          .post(`/api/v1/events/${event.id}/payouts`)
          .send({
            recipientUserId: user.id,
            direction: 'IN',
            amount: 100,
            bankAccount: BANK,
          })
          .auth(token, { type: 'bearer' })
          .expect(400);
        expect(body.errorCode).toBe('PAYOUT_BANK_DETAILS_DIRECTION');
      });

      it('are added by the recipient when signing, and locked with it', async () => {
        const { event, token } = await setup('TREASURER');
        const counselor = await addManager(event, 'COUNSELOR');
        const payout = await createPayout(event, token, {
          recipientUserId: counselor.user.id,
        });
        const payoutUrl = `/api/v1/events/${event.id}/payouts/${payout.id}`;

        // Signing is the only way the recipient writes them.
        await request()
          .patch(payoutUrl)
          .send({ bankAccount: BANK })
          .auth(counselor.token, { type: 'bearer' })
          .expect(403);

        const { body } = await request()
          .put(`${payoutUrl}/signature`)
          .send({ signature: SIGNATURE, bankAccount: BANK })
          .auth(counselor.token, { type: 'bearer' })
          .expect(200);
        expect(body.data.bankAccount.iban).toBe('DE89370400440532013000');
        expect(body.data.bankAccountLocked).toBe(true);

        const signed = await prisma.auditLog.findFirstOrThrow({
          where: { entityId: payout.id, action: 'signed' },
        });
        expect(signed.details).toMatchObject({
          changedFields: ['bankAccount'],
        });

        const { body: locked } = await request()
          .patch(payoutUrl)
          .send({ bankAccount: { ...BANK, holder: 'Someone else' } })
          .auth(token, { type: 'bearer' })
          .expect(409);
        expect(locked.errorCode).toBe('PAYOUT_BANK_DETAILS_LOCKED');

        // The same details again are no change.
        await request()
          .patch(payoutUrl)
          .send({ bankAccount: BANK, note: 'Transfer' })
          .auth(token, { type: 'bearer' })
          .expect(200);

        await request()
          .delete(`${payoutUrl}/signature`)
          .auth(token, { type: 'bearer' })
          .expect(200);
        await request()
          .patch(payoutUrl)
          .send({ bankAccount: null })
          .auth(token, { type: 'bearer' })
          .expect(200);
      });

      it('stay editable with a scan until paid', async () => {
        const { event, user, token } = await setup('TREASURER');
        const payout = await createPayout(event, token, {
          recipientUserId: user.id,
        });
        const payoutUrl = `/api/v1/events/${event.id}/payouts/${payout.id}`;
        await attachFile({ payoutId: payout.id });

        await request()
          .patch(payoutUrl)
          .send({ bankAccount: BANK, paidOn: '2026-07-28' })
          .auth(token, { type: 'bearer' })
          .expect(200);

        const { body } = await request()
          .patch(payoutUrl)
          .send({ bankAccount: null })
          .auth(token, { type: 'bearer' })
          .expect(409);
        expect(body.errorCode).toBe('PAYOUT_BANK_DETAILS_LOCKED');
        // Paid by mistake: unmarking it frees them in the same save.
        const { body: unmarked } = await request()
          .patch(payoutUrl)
          .send({ paidOn: null, bankAccount: null })
          .auth(token, { type: 'bearer' })
          .expect(200);
        expect(unmarked.data.bankAccount).toBeNull();
      });
    });

    it('refuses a payout without a recipient', async () => {
      const { event, token } = await setup();

      await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({ direction: 'OUT', amount: 100, paidOn: '2026-07-24' })
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it.each([
      { role: 'TREASURER', status: 201 },
      { role: 'COORDINATOR', status: 403 },
      { role: 'COUNSELOR', status: 403 },
    ])('lets $role record payouts: $status', async ({ role, status }) => {
      const { event, token } = await setup(role);

      await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({
          recipientName: 'Tomasz',
          direction: 'OUT',
          amount: 25000,
          paidOn: '2026-07-20',
        })
        .auth(token, { type: 'bearer' })
        .expect(status);
    });

    it('fixes the prefix once the first payout exists', async () => {
      const { event, token } = await setup();

      await request()
        .patch(`/api/v1/events/${event.id}/finances/settings`)
        .send({ payoutNumberPrefix: 'A' })
        .auth(token, { type: 'bearer' })
        .expect(200);

      const { body: payout } = await request()
        .post(`/api/v1/events/${event.id}/payouts`)
        .send({
          recipientName: 'Marie',
          direction: 'OUT',
          amount: 8865,
          paidOn: '2026-07-28',
        })
        .auth(token, { type: 'bearer' })
        .expect(201);
      expect(payout.data.label).toBe('A1');

      const { body: settings } = await request()
        .get(`/api/v1/events/${event.id}/finances/settings`)
        .auth(token, { type: 'bearer' })
        .expect(200);
      expect(settings.data).toEqual({
        payoutNumberPrefix: 'A',
        payoutNumberPrefixLocked: true,
        incomeNumberPrefix: 'I',
        incomeNumberPrefixLocked: false,
      });

      await request()
        .delete(`/api/v1/events/${event.id}/payouts/${payout.data.id}`)
        .auth(token, { type: 'bearer' })
        .expect(204);

      const { body } = await request()
        .patch(`/api/v1/events/${event.id}/finances/settings`)
        .send({ payoutNumberPrefix: 'P' })
        .auth(token, { type: 'bearer' })
        .expect(409);
      expect(body.errorCode).toBe('PAYOUT_PREFIX_LOCKED');
    });
  });

  describe('summary', () => {
    it('nets refunds and splits what people and event funds paid', async () => {
      const { event, user, token } = await setup();

      await createExpense(event, token, { amount: 50000 });
      await createExpense(event, token, { type: 'REFUND', amount: 50000 });
      await createExpense(event, token, {
        amount: 18645,
        paidByUserId: user.id,
      });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/summary`)
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(body.data).toMatchObject({
        expenses: 68645,
        refunds: 50000,
        total: 18645,
        owedToPeople: 18645,
        paidByPeople: 18645,
        paidByFunds: 50000,
        receiptCount: 3,
        receiptsWithoutFile: [1, 2, 3],
        receiptsPending: [],
      });
    });
  });

  it('suggests managers and names typed before', async () => {
    const { event, user, token } = await setup();
    await createExpense(event, token, { paidByName: 'Club' });

    const { body } = await request()
      .get(`/api/v1/events/${event.id}/finances/parties`)
      .auth(token, { type: 'bearer' })
      .expect(200);

    expect(body.data.managers).toEqual([
      { userId: user.id, name: user.name, role: 'DIRECTOR', expired: false },
    ]);
    expect(body.data.names).toEqual(['Club']);
    expect(body.data.selfUserId).toBe(user.id);
  });

  it('suggests managers whose access expired, after the others', async () => {
    const { event, user, token } = await setup();
    const { user: former } = await addManager(event, 'COUNSELOR', {
      expired: true,
    });
    await prisma.user.update({ where: { id: former.id }, data: { name: 'A' } });
    await prisma.user.update({ where: { id: user.id }, data: { name: 'Z' } });

    const { body } = await request()
      .get(`/api/v1/events/${event.id}/finances/parties`)
      .auth(token, { type: 'bearer' })
      .expect(200);

    expect(body.data.managers).toEqual([
      { userId: user.id, name: 'Z', role: 'DIRECTOR', expired: false },
      { userId: former.id, name: 'A', role: 'COUNSELOR', expired: true },
    ]);
  });

  describe('export', () => {
    // Collects a binary response body instead of reading it as text.
    const binary = (
      res: NodeJS.ReadableStream,
      done: (err: Error | null, body: unknown) => void,
    ) => {
      const chunks: Uint8Array[] = [];
      res.on('data', (chunk: Uint8Array) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    };

    it('writes the expenses as CSV in the reader’s language', async () => {
      const { event, token } = await setup('TREASURER');
      await createExpense(event, token, {
        amount: 4780,
        description: 'Pizza, drinks',
        vendor: 'Pizzeria Roma',
      });
      await createExpense(event, token, { type: 'REFUND', amount: 1240 });

      const { text, headers } = await request()
        .get(`/api/v1/events/${event.id}/finances/export?format=csv`)
        .set('Accept-Language', 'de-DE')
        .auth(token, { type: 'bearer' })
        .expect(200);

      expect(headers['content-type']).toContain('text/csv');
      expect(headers['content-disposition']).toContain('finanzen-');
      const lines = text.replace('﻿', '').trim().split('\r\n');
      expect(lines[0]).toContain('Beleg-Nr.');
      expect(lines[0]).toContain('Bezahlt an');
      expect(lines).toHaveLength(3);
      expect(lines[1]).toContain('"Pizza, drinks",Pizzeria Roma');
      expect(lines[2]).toContain('Erstattung');
      expect(lines[2]).toContain('-12.4');
    });

    it('builds a workbook with expenses, payouts, fees and categories', async () => {
      const { event, token } = await setup();
      await createExpense(event, token);

      const { body, headers } = await request()
        .get(`/api/v1/events/${event.id}/finances/export`)
        .auth(token, { type: 'bearer' })
        .buffer(true)
        .parse(binary as Parameters<ReturnType<typeof request>['parse']>[0])
        .expect(200);

      expect(headers['content-type']).toContain('spreadsheetml');
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(body as ArrayBuffer);
      // A director may see payments, so the fees come along.
      expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
        'Expenses',
        'Payouts',
        'Income',
        'Registration fees',
        'Categories',
      ]);
      expect(workbook.getWorksheet('Expenses')?.rowCount).toBe(2);
    });

    it('streams an empty archive when no receipt has a file', async () => {
      const { event, token } = await setup();
      await createExpense(event, token);

      const { headers } = await request()
        .get(`/api/v1/events/${event.id}/finances/receipts`)
        .auth(token, { type: 'bearer' })
        .buffer(true)
        .parse(binary as Parameters<ReturnType<typeof request>['parse']>[0])
        .expect(200);

      expect(headers['content-type']).toContain('application/zip');
    });

    it('names each receipt file by its number', async () => {
      const { event, token } = await setup();
      const first = await createExpense(event, token);
      const second = await createExpense(event, token);
      await attachFile({ expenseId: first.id });
      await attachFile({ expenseId: second.id });
      await attachFile({ expenseId: second.id });

      const { body } = await request()
        .get(`/api/v1/events/${event.id}/finances/receipts`)
        .auth(token, { type: 'bearer' })
        .buffer(true)
        .parse(binary as Parameters<ReturnType<typeof request>['parse']>[0])
        .expect(200);

      // Stored entries keep their names readable in the archive.
      const archive = (body as Buffer).toString('latin1');
      expect(archive.startsWith('PK')).toBe(true);
      for (const name of ['001', '002', '002-2']) {
        expect(archive).toContain(name);
      }
    });

    it('cuts the connection when a receipt file cannot be read', async () => {
      const { event, token } = await setup();
      const created = await createExpense(event, token);
      await attachFile({ expenseId: created.id }, false);

      await expect(
        request()
          .get(`/api/v1/events/${event.id}/finances/receipts`)
          .auth(token, { type: 'bearer' })
          .buffer(true)
          .parse(binary as Parameters<ReturnType<typeof request>['parse']>[0]),
      ).rejects.toThrow();
    });

    it('accepts group folders and rejects unknown layouts', async () => {
      const { event, token } = await setup();
      await createExpense(event, token);

      const { headers } = await request()
        .get(`/api/v1/events/${event.id}/finances/receipts?folders=group`)
        .auth(token, { type: 'bearer' })
        .buffer(true)
        .parse(binary as Parameters<ReturnType<typeof request>['parse']>[0])
        .expect(200);
      expect(headers['content-type']).toContain('application/zip');

      await request()
        .get(`/api/v1/events/${event.id}/finances/receipts?folders=category`)
        .auth(token, { type: 'bearer' })
        .expect(400);
    });

    it.each(['COUNSELOR', 'VIEWER'])(
      'refuses the export to a %s',
      async (role) => {
        const { event, token } = await setup(role);

        await request()
          .get(`/api/v1/events/${event.id}/finances/export`)
          .auth(token, { type: 'bearer' })
          .expect(403);
        await request()
          .get(`/api/v1/events/${event.id}/finances/receipts`)
          .auth(token, { type: 'bearer' })
          .expect(403);
      },
    );
  });
});
