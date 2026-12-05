import { beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '#core/i18n/i18n.client';
import {
  buildPayoutStatement,
  freezeStatement,
  isStatementOutdated,
  statementWordingChanges,
  type StatementCategory,
  type StatementExpense,
  type StatementPayout,
} from '#app/payout/payout.statement';

const expense = (overrides: Partial<StatementExpense>): StatementExpense => ({
  id: `e${String(overrides.receiptNumber ?? 1)}`,
  receiptNumber: 1,
  type: 'EXPENSE',
  amount: 1000,
  date: '2026-07-20',
  paidOn: '2026-07-20',
  description: 'Groceries',
  categoryId: null,
  paidByUserId: 'lena',
  paidByName: 'Lena',
  ...overrides,
});

const payout = (overrides: Partial<StatementPayout>): StatementPayout => ({
  id: `p${String(overrides.number ?? 1)}`,
  number: 1,
  direction: 'OUT',
  amount: 1000,
  paidOn: '2026-07-28',
  recipientUserId: 'lena',
  recipientName: 'Lena',
  createdAt: new Date('2026-07-28T10:00:00Z'),
  ...overrides,
});

const context = {
  locale: 'de-DE',
  currency: 'EUR',
  timezone: 'Europe/Berlin',
  payoutNumberPrefix: 'P',
  eventName: { default: 'Sommerlager' },
  organizer: 'Verein',
  categories: [] as StatementCategory[],
};

describe('buildPayoutStatement', () => {
  it('lists only the recipient’s receipts and settles the balance', () => {
    const expenses = [
      expense({ receiptNumber: 3, amount: 15210 }),
      expense({ receiptNumber: 1, amount: 41200 }),
      expense({ receiptNumber: 2, paidByUserId: 'jonas', paidByName: 'Jonas' }),
      expense({ receiptNumber: 4, type: 'REFUND', amount: 1240 }),
    ];
    const advance = payout({ number: 1, amount: 20000 });
    const settle = payout({ number: 2, amount: 35170 });

    const statement = buildPayoutStatement(
      settle,
      expenses,
      [advance, settle],
      4,
    );

    expect(statement.expenses.map((e) => e.receiptNumber)).toEqual([1, 3, 4]);
    expect(statement).toMatchObject({
      paid: 56410,
      refunds: 1240,
      before: 35170,
      after: 0,
    });
    expect(statement.earlier).toEqual([advance]);
  });

  it('lists invoices the recipient has not paid yet, apart', () => {
    const statement = buildPayoutStatement(
      payout({ number: 1, amount: 1000 }),
      [
        expense({ receiptNumber: 1 }),
        expense({ receiptNumber: 2, amount: 3000, paidOn: null }),
      ],
      [],
      2,
    );

    expect(statement.expenses.map((e) => e.receiptNumber)).toEqual([1, 2]);
    expect(statement).toMatchObject({
      paid: 1000,
      unpaid: 3000,
      before: 4000,
      after: 3000,
    });
  });

  it('leaves out unpaid invoices for a statement frozen before', () => {
    const statement = buildPayoutStatement(
      payout({ number: 1 }),
      [
        expense({ receiptNumber: 1 }),
        expense({ receiptNumber: 2, paidOn: null }),
      ],
      [],
      2,
      false,
    );

    expect(statement.expenses.map((e) => e.receiptNumber)).toEqual([1]);
  });

  it('leaves out receipts numbered after the payout was made', () => {
    const statement = buildPayoutStatement(
      payout({}),
      [expense({ receiptNumber: 1 }), expense({ receiptNumber: 2 })],
      [],
      1,
    );

    expect(statement.expenses.map((e) => e.receiptNumber)).toEqual([1]);
  });

  it('matches a person without an account by exact name', () => {
    const statement = buildPayoutStatement(
      payout({ recipientUserId: null, recipientName: 'Club' }),
      [
        expense({ paidByUserId: null, paidByName: 'Club', amount: 5000 }),
        expense({ paidByUserId: null, paidByName: 'club', amount: 9000 }),
      ],
      [],
      10,
    );

    expect(statement.paid).toBe(5000);
  });

  it('adds money handed back', () => {
    const statement = buildPayoutStatement(
      payout({ direction: 'IN', amount: 6600 }),
      [],
      [],
      0,
    );

    expect(statement.after).toBe(6600);
  });
});

describe('frozen statements', () => {
  beforeAll(async () => {
    await initI18n();
  });

  const settle = payout({ number: 2, amount: 4780 });
  const expenses = [expense({ amount: 4780 })];
  const frozen = () => ({
    ...settle,
    statement: freezeStatement(settle, expenses, [], 1, context),
  });

  it('writes the slip as text in the creator’s language', () => {
    const { content } = frozen().statement;

    expect(content.createdOn).toBe('28.07.2026');
    expect(content.expenses).toEqual([
      {
        number: '#1',
        date: '20.07.2026',
        description: 'Groceries',
        amount: '47,80 €',
      },
    ]);
    expect(content.totals.at(-1)).toEqual({
      label: 'Auszahlung',
      amount: '−47,80 €',
      strong: true,
    });
    expect(content.balanceAfter.label).toBe('Danach noch offen');
    expect(content.balanceAfter.amount).toBe('0,00 €');
    expect(content.declaration).toContain('„Sommerlager“');
  });

  it('lists the total, earlier payouts and this one, without a subtotal', () => {
    const advance = payout({ number: 1, amount: 2000, paidOn: '2026-07-01' });
    const { content } = freezeStatement(
      payout({ number: 2, amount: 2780 }),
      expenses,
      [advance],
      1,
      context,
    );

    expect(content.totals.map((line) => line.label)).toEqual([
      'Ausgelegt',
      'Bereits ausgezahlt · P1 · 01.07.2026',
      'Auszahlung',
    ]);
  });

  describe('breakdown', () => {
    const categories: StatementCategory[] = [
      { id: 'food', parentId: null, name: { default: 'Essen' }, position: 1 },
      { id: 'travel', parentId: null, name: { default: 'Fahrt' }, position: 0 },
      { id: 'bus', parentId: 'travel', name: { default: 'Bus' }, position: 0 },
    ];
    const receipts = [
      expense({ receiptNumber: 1, amount: 12000, categoryId: 'food' }),
      expense({ receiptNumber: 2, amount: 3000, categoryId: 'bus' }),
      expense({ receiptNumber: 3, amount: 1550, categoryId: 'travel' }),
      expense({ receiptNumber: 4, amount: 1000 }),
      expense({
        receiptNumber: 5,
        type: 'REFUND',
        amount: 500,
        categoryId: 'food',
      }),
    ];
    const advance = payout({ number: 1, amount: 5000, paidOn: '2026-07-01' });
    const freeze = (amount: number) =>
      freezeStatement(payout({ number: 2, amount }), receipts, [advance], 5, {
        ...context,
        categories,
      }).content.breakdown;

    it('sums the receipts per top-level category, refunds netted', () => {
      expect(freeze(12050)?.categories).toEqual([
        { label: 'Fahrt', amount: '45,50 €' },
        { label: 'Essen', amount: '115,00 €' },
        { label: 'Ohne Kategorie', amount: '10,00 €' },
      ]);
      expect(freeze(12050)?.receipts.amount).toBe('170,50 €');
      expect(freeze(12050)?.earlier).toEqual([
        { label: 'Bereits ausgezahlt · P1 · 01.07.2026', amount: '−50,00 €' },
      ]);
    });

    it('ends on the payout when it settles the balance', () => {
      expect(freeze(12050)).toMatchObject({
        open: null,
        payout: { label: 'Auszahlung', amount: '120,50 €' },
        remaining: null,
      });
    });

    it('spells out what stays open after a partial payout', () => {
      expect(freeze(10000)).toMatchObject({
        open: { amount: '120,50 €' },
        payout: { amount: '−100,00 €' },
        remaining: { label: 'Danach noch offen', amount: '20,50 €' },
      });
    });

    it('leaves out the categories when no receipt has one', () => {
      const { content } = freezeStatement(settle, expenses, [], 1, context);

      expect(content.breakdown?.categories).toEqual([]);
    });
  });

  it('names the event in its language and every group’s organizer', () => {
    const { content } = freezeStatement(settle, expenses, [], 1, {
      ...context,
      eventName: { gb: 'Summer Camp', de: 'Sommerlager' },
      organizer: { de: 'Verein', fr: 'Association', gb: 'Verein' },
    });

    expect(content.eventName).toBe('Sommerlager');
    expect(content.organizer).toBe('Verein / Association');
  });

  it('is outdated only when its figures change', () => {
    const outdated = (list: StatementExpense[]) =>
      isStatementOutdated(frozen(), list, []);

    expect(outdated(expenses)).toBe(false);
    expect(outdated([...expenses, expense({ receiptNumber: 2 })])).toBe(false);
    expect(
      outdated([expense({ amount: 4780, date: null, description: 'Food' })]),
    ).toBe(false);
    expect(outdated([expense({ amount: 4000 })])).toBe(true);
    expect(outdated([expense({ amount: 4780, type: 'REFUND' })])).toBe(true);
    expect(outdated([expense({ amount: 4780, paidByUserId: 'jonas' })])).toBe(
      true,
    );
    expect(outdated([])).toBe(true);
  });

  it('stays current when a listed invoice is paid later', () => {
    const invoice = expense({ amount: 4780, paidOn: null });
    const payout1 = {
      ...settle,
      statement: freezeStatement(settle, [invoice], [], 1, context),
    };

    expect(payout1.statement.content.expenses[0]?.date).toContain(
      'Noch nicht bezahlt',
    );
    expect(payout1.statement.content.declaration).toContain(
      'bezahle ich selbst',
    );
    expect(
      isStatementOutdated(payout1, [{ ...invoice, paidOn: '2026-07-30' }], []),
    ).toBe(false);
  });

  // Frozen before unpaid invoices were listed: paying one still joins it.
  it('keeps the old rule for a statement without unpaid invoices', () => {
    const paid = expense({ receiptNumber: 1, amount: 4780 });
    const invoice = expense({ receiptNumber: 2, paidOn: null });
    const statement = freezeStatement(settle, [paid], [], 2, context);
    const legacy = {
      ...settle,
      statement: {
        ...statement,
        basis: { ...statement.basis, includesUnpaid: undefined },
      },
    };

    expect(isStatementOutdated(legacy, [paid, invoice], [])).toBe(false);
    expect(
      isStatementOutdated(
        legacy,
        [paid, { ...invoice, paidOn: '2026-07-30' }],
        [],
      ),
    ).toBe(true);
  });

  it('is outdated when an earlier payout changes', () => {
    const advance = payout({ number: 1, amount: 2000 });
    const payout2 = {
      ...settle,
      statement: freezeStatement(settle, expenses, [advance], 1, context),
    };

    expect(isStatementOutdated(payout2, expenses, [advance])).toBe(false);
    expect(
      isStatementOutdated(payout2, expenses, [{ ...advance, paidOn: null }]),
    ).toBe(false);
    expect(isStatementOutdated(payout2, expenses, [])).toBe(true);
  });

  it('reports reworded and redated receipts apart from the figures', () => {
    const changes = (list: StatementExpense[]) =>
      statementWordingChanges(frozen(), list);

    expect(changes(expenses)).toEqual([]);
    expect(changes([expense({ amount: 4000 })])).toEqual([]);
    expect(changes([])).toEqual([]);
    expect(
      changes([expense({ amount: 4780, description: 'Breakfast' })]),
    ).toEqual([{ number: '#1', description: 'Breakfast' }]);
    expect(changes([expense({ amount: 4780, date: null })])).toEqual([
      { number: '#1', date: null },
    ]);
  });

  it('compares no dates on a statement frozen without them', () => {
    const statement = freezeStatement(settle, expenses, [], 1, context);
    const legacy = {
      statement: {
        ...statement,
        basis: {
          ...statement.basis,
          expenses: statement.basis.expenses.map(({ date: _, ...e }) => e),
        },
      },
    };

    expect(
      statementWordingChanges(legacy, [
        expense({ amount: 4780, date: '2026-07-21' }),
      ]),
    ).toEqual([]);
  });
});
