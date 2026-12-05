import { z } from 'zod';
import i18n from '#core/i18n/i18n.client';
import {
  allGroupValues,
  formatMoney,
  payerKey,
  recipientKey,
  translate,
} from '@inscriva/common/utils';
import type {
  ExpenseType,
  PayoutDirection,
  PayoutStatementChange,
  PayoutStatementContent,
  PerGroup,
  Translatable,
} from '@inscriva/common/entities';

export interface StatementExpense {
  id: string;
  receiptNumber: number;
  type: ExpenseType;
  amount: number;
  date: string | null;
  /** `null` for an invoice still to pay: nobody has laid out the money yet. */
  paidOn: string | null;
  description: string;
  categoryId: string | null;
  paidByUserId: string | null;
  paidByName: string | null;
}

export interface StatementPayout {
  id: string;
  number: number;
  direction: PayoutDirection;
  amount: number;
  paidOn: string | null;
  recipientUserId: string | null;
  recipientName: string;
  createdAt: Date;
}

/**
 * What the outdated check compares: the figures only. A receipt's date or
 * description may still change without invalidating the slip; that is
 * reported apart, see `statementWordingChanges`.
 */
interface PayoutStatementBasis {
  /** The event's last receipt number at creation: later ones aren't listed. */
  receiptsUpTo: number;
  /**
   * Lists invoices still to pay too, so paying one later changes nothing.
   * Missing on statements frozen before, which list paid receipts only.
   */
  includesUnpaid?: boolean | undefined;
  expenses: {
    id: string;
    receiptNumber: number;
    type: ExpenseType;
    amount: number;
    /** The receipt date as frozen; missing on statements frozen before. */
    date?: string | null | undefined;
  }[];
  payouts: { id: string; direction: PayoutDirection; amount: number }[];
}

/** What `Payout.statement` holds. */
export interface FrozenStatement {
  content: PayoutStatementContent;
  basis: PayoutStatementBasis;
}

const line = z.object({
  label: z.string(),
  amount: z.string(),
  strong: z.boolean().optional(),
});

// What a payout row is expected to hold; checked on read, not trusted.
const FrozenStatementSchema = z.object({
  content: z.object({
    locale: z.string(),
    eventName: z.string(),
    organizer: z.string(),
    createdOn: z.string(),
    expenses: z.array(
      z.object({
        number: z.string(),
        date: z.string(),
        description: z.string(),
        amount: z.string(),
      }),
    ),
    totals: z.array(line),
    balanceAfter: line,
    breakdown: z
      .object({
        categories: z.array(line),
        receipts: line,
        earlier: z.array(line),
        open: line.nullable(),
        payout: line,
        remaining: line.nullable(),
      })
      .optional(),
    declaration: z.string(),
  }),
  basis: z.object({
    receiptsUpTo: z.number().int(),
    includesUnpaid: z.boolean().optional(),
    expenses: z.array(
      z.object({
        id: z.string(),
        receiptNumber: z.number().int(),
        type: z.enum(['EXPENSE', 'REFUND']),
        amount: z.number().int(),
        date: z.string().nullable().optional(),
      }),
    ),
    payouts: z.array(
      z.object({
        id: z.string(),
        direction: z.enum(['OUT', 'IN']),
        amount: z.number().int(),
      }),
    ),
  }),
}) satisfies z.ZodType<FrozenStatement>;

/** The stored statement, or a clear error if a row doesn't hold one. */
export function readStatement(json: unknown): FrozenStatement {
  return FrozenStatementSchema.parse(json);
}

interface Statement {
  receiptsUpTo: number;
  includesUnpaid: boolean;
  expenses: StatementExpense[];
  earlier: StatementPayout[];
  paid: number;
  refunds: number;
  /** Invoices still to pay, net of refunds still to receive. */
  unpaid: number;
  /**
   * Balance before this payout: paid − refunds + unpaid − earlier out +
   * earlier in.
   */
  before: number;
  after: number;
}

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const moved = (list: Pick<StatementPayout, 'direction' | 'amount'>[]) =>
  sum(list.map((p) => (p.direction === 'OUT' ? -p.amount : p.amount)));

/**
 * The recipient's receipts and earlier payouts as of the payout's creation:
 * what they confirm. Later records belong to later statements; receipts go
 * by number, which no clock can skew.
 */
export function buildPayoutStatement(
  payout: StatementPayout,
  expenses: readonly StatementExpense[],
  payouts: readonly StatementPayout[],
  receiptsUpTo: number,
  includesUnpaid = true,
): Statement {
  const recipient = recipientKey(payout);
  const own = expenses
    .filter(
      (e) =>
        e.receiptNumber <= receiptsUpTo &&
        (includesUnpaid || e.paidOn !== null) &&
        payerKey(e) === recipient,
    )
    .sort((a, b) => a.receiptNumber - b.receiptNumber);
  const settledOwn = own.filter((e) => e.paidOn !== null);
  const earlier = payouts
    .filter((p) => p.number < payout.number && recipientKey(p) === recipient)
    .sort((a, b) => a.number - b.number);

  const paid = sum(
    settledOwn.filter((e) => e.type === 'EXPENSE').map((e) => e.amount),
  );
  const refunds = sum(
    settledOwn.filter((e) => e.type === 'REFUND').map((e) => e.amount),
  );
  const unpaid = sum(
    own
      .filter((e) => e.paidOn === null)
      .map((e) => (e.type === 'REFUND' ? -e.amount : e.amount)),
  );
  const before = paid - refunds + unpaid + moved(earlier);

  return {
    receiptsUpTo,
    includesUnpaid,
    expenses: own,
    earlier,
    paid,
    refunds,
    unpaid,
    before,
    after: before + moved([payout]),
  };
}

function statementBasis(statement: Statement): PayoutStatementBasis {
  return {
    receiptsUpTo: statement.receiptsUpTo,
    ...(statement.includesUnpaid && { includesUnpaid: true }),
    expenses: statement.expenses.map((e) => ({
      id: e.id,
      receiptNumber: e.receiptNumber,
      type: e.type,
      amount: e.amount,
      date: e.date,
    })),
    payouts: statement.earlier.map((p) => ({
      id: p.id,
      direction: p.direction,
      amount: p.amount,
    })),
  };
}

/** Field by field: the database doesn't keep a JSON object's key order. */
function sameBasis(a: PayoutStatementBasis, b: PayoutStatementBasis): boolean {
  return (
    a.receiptsUpTo === b.receiptsUpTo &&
    a.expenses.length === b.expenses.length &&
    a.payouts.length === b.payouts.length &&
    a.expenses.every((e, i) => {
      // Same length, checked above.
      const other = b.expenses[i];
      return (
        e.id === other.id &&
        e.receiptNumber === other.receiptNumber &&
        e.type === other.type &&
        e.amount === other.amount
      );
    }) &&
    a.payouts.every((p, i) => {
      const other = b.payouts[i];
      return (
        p.id === other.id &&
        p.direction === other.direction &&
        p.amount === other.amount
      );
    })
  );
}

export interface StatementCategory {
  id: string;
  parentId: string | null;
  name: Translatable;
  position: number;
}

export interface StatementContext {
  locale: string;
  currency: string;
  timezone: string;
  payoutNumberPrefix: string;
  eventName: Translatable;
  organizer: PerGroup<string>;
  /** The event's expense categories, to sum the receipts by top level. */
  categories: readonly StatementCategory[];
}

/**
 * Net receipts per top-level category, in the categories' order, those
 * without one last. Empty when no receipt has a category: one line would
 * only repeat the total.
 */
function sumByCategory(
  expenses: readonly StatementExpense[],
  categories: readonly StatementCategory[],
): { category: StatementCategory | null; amount: number }[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const topLevel = (id: string | null) => {
    const category = id ? byId.get(id) : undefined;
    return category?.parentId
      ? (byId.get(category.parentId) ?? category)
      : (category ?? null);
  };

  const sums = new Map<StatementCategory | null, number>();
  for (const e of expenses) {
    const key = topLevel(e.categoryId);
    const amount = e.type === 'REFUND' ? -e.amount : e.amount;
    sums.set(key, (sums.get(key) ?? 0) + amount);
  }
  if (sums.size === 1 && sums.has(null)) {
    return [];
  }

  return [...sums]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => {
      if (!a.category || !b.category) {
        return a.category ? -1 : 1;
      }
      return a.category.position - b.category.position;
    });
}

/** The slip's text, formatted once; it is printed as is from then on. */
function renderStatementContent(
  payout: StatementPayout,
  statement: Statement,
  context: StatementContext,
): PayoutStatementContent {
  const { locale } = context;
  const t = i18n.getFixedT(locale, 'finance', 'statement');
  const money = (minor: number) => formatMoney(minor, context.currency, locale);
  const numeric = {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  } as const;
  // `YYYY-MM-DD` is a calendar date: formatted in UTC, it never shifts a day.
  const day = (value: string) =>
    new Intl.DateTimeFormat(locale, { ...numeric, timeZone: 'UTC' }).format(
      new Date(`${value}T00:00:00Z`),
    );
  const label = (p: Pick<StatementPayout, 'number'>) =>
    `${context.payoutNumberPrefix}${p.number.toString()}`;
  const sign = (p: Pick<StatementPayout, 'direction' | 'amount'>) =>
    `${p.direction === 'OUT' ? '−' : '+'}${money(p.amount)}`;
  // A status would go stale once it is paid; a date stays true.
  const alreadyLabel = (p: StatementPayout) =>
    [t(`already${p.direction}`), label(p), p.paidOn && day(p.paidOn)]
      .filter(Boolean)
      .join(' · ');

  const eventName = translate(context.eventName, locale) ?? '';
  const settled = statement.after === 0;

  return {
    locale,
    eventName,
    // A payout belongs to no group, so the slip names every group's organizer.
    organizer: allGroupValues(context.organizer).filter(Boolean).join(' / '),
    createdOn: new Intl.DateTimeFormat(locale, {
      ...numeric,
      timeZone: context.timezone,
    }).format(payout.createdAt),
    expenses: statement.expenses.map((e) => ({
      number: `#${e.receiptNumber.toString()}`,
      // Marked, so the slip shows what the recipient still has to pay.
      date: [
        e.date ? day(e.date) : t('receiptPending'),
        e.paidOn === null && t('notPaidYet'),
      ]
        .filter(Boolean)
        .join(' · '),
      description: e.description,
      amount: money(e.type === 'REFUND' ? -e.amount : e.amount),
    })),
    totals: [
      { label: t('paid'), amount: money(statement.paid) },
      ...(statement.unpaid !== 0
        ? [{ label: t('unpaid'), amount: money(statement.unpaid) }]
        : []),
      ...(statement.refunds > 0
        ? [{ label: t('refunds'), amount: `−${money(statement.refunds)}` }]
        : []),
      ...statement.earlier.map((p) => ({
        label: alreadyLabel(p),
        amount: sign(p),
      })),
      {
        // The slip's own number is in its header.
        label: t(payout.direction),
        amount: sign(payout),
        strong: true,
      },
    ],
    balanceAfter: { label: t('remaining'), amount: money(statement.after) },
    breakdown: {
      categories: sumByCategory(statement.expenses, context.categories).map(
        ({ category, amount }) => ({
          label: category
            ? (translate(category.name, locale) ?? '')
            : t('uncategorized'),
          amount: money(amount),
        }),
      ),
      receipts: {
        label: t('receiptsTotal'),
        amount: money(statement.paid - statement.refunds + statement.unpaid),
      },
      earlier: statement.earlier.map((p) => ({
        label: alreadyLabel(p),
        amount: sign(p),
      })),
      // Settled, the payout is the result; otherwise the gap is spelled out.
      ...(settled
        ? {
            open: null,
            payout: {
              label: t(payout.direction),
              amount: money(payout.amount),
            },
            remaining: null,
          }
        : {
            open: { label: t('open'), amount: money(statement.before) },
            payout: { label: t(payout.direction), amount: sign(payout) },
            remaining: {
              label: t('remaining'),
              amount: money(statement.after),
            },
          }),
    },
    declaration: [
      t('declaration', { event: eventName }),
      statement.unpaid !== 0 && t('declarationUnpaid'),
    ]
      .filter(Boolean)
      .join(' '),
  };
}

/** Freezes a new payout's statement: the slip text and what it rests on. */
export function freezeStatement(
  payout: StatementPayout,
  expenses: readonly StatementExpense[],
  payouts: readonly StatementPayout[],
  receiptsUpTo: number,
  context: StatementContext,
): FrozenStatement {
  const statement = buildPayoutStatement(
    payout,
    expenses,
    payouts,
    receiptsUpTo,
  );

  return {
    content: renderStatementContent(payout, statement, context),
    basis: statementBasis(statement),
  };
}

/** Whether the data behind a frozen statement has changed since. */
export function isStatementOutdated(
  payout: StatementPayout & { statement: unknown },
  expenses: readonly StatementExpense[],
  payouts: readonly StatementPayout[],
): boolean {
  const frozen = readStatement(payout.statement);
  const current = statementBasis(
    buildPayoutStatement(
      payout,
      expenses,
      payouts,
      frozen.basis.receiptsUpTo,
      frozen.basis.includesUnpaid ?? false,
    ),
  );

  return !sameBasis(frozen.basis, current);
}

/**
 * Listed receipts reworded or redated since the slip was frozen: its figures
 * still hold, only a label is stale. Receipts no longer listed are left to
 * the outdated check.
 */
export function statementWordingChanges(
  payout: { statement: unknown },
  expenses: readonly StatementExpense[],
): PayoutStatementChange[] {
  const { basis, content } = readStatement(payout.statement);
  const byId = new Map(expenses.map((e) => [e.id, e]));

  return basis.expenses.flatMap((listed, index) => {
    const current = byId.get(listed.id);
    // Built from the same list: one line per receipt, in the same order.
    const line = content.expenses[index];
    if (!current) {
      return [];
    }
    const reworded = current.description !== line.description;
    const redated = listed.date !== undefined && current.date !== listed.date;
    if (!reworded && !redated) {
      return [];
    }

    return [
      {
        number: line.number,
        ...(reworded && { description: current.description }),
        ...(redated && { date: current.date }),
      },
    ];
  });
}
