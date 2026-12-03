import i18n from '#core/i18n/i18n.client';
import type { CellValue, Sheet } from '#utils/spreadsheet';
import { zipPathSegment } from '#utils/zip';
import {
  computeCategoryTotals,
  summarizeIncome,
} from '#app/finance/finance.balances';
import {
  formatIban,
  fromMinorUnits,
  translate,
} from '@camp-registration/common/utils';
import type { Translatable } from '@camp-registration/common/entities';
import type { FeeExportPayment } from '#app/payment/payment.service';
import type {
  Expense,
  FinanceCategory,
  File,
  Income,
  Payout,
} from '#generated/prisma/client';

export interface FinanceExportData {
  currency: string;
  payoutNumberPrefix: string;
  incomeNumberPrefix: string;
  expenses: (Expense & { files: Pick<File, 'id'>[] })[];
  payouts: Payout[];
  incomes: (Income & { files: Pick<File, 'id'>[] })[];
  categories: FinanceCategory[];
  /** Only for those who may see payments. */
  fees?: FeeExportPayment[] | undefined;
}

const MONEY = '#,##0.00';
const DATE = 'yyyy-mm-dd';

/** `YYYY-MM-DD` as a date Excel can sort and sum by. */
function excelDate(date: string): Date;
function excelDate(date: string | null): Date | null;
function excelDate(date: string | null): Date | null {
  return date ? new Date(`${date}T00:00:00Z`) : null;
}

/**
 * Expenses, payouts, income and category totals as sheets for the
 * treasurer's own tool. Payouts stay on a sheet of their own: they are transfers, not costs,
 * and a tool importing everything as expenses would count money twice.
 */
export function buildFinanceSheets(
  data: FinanceExportData,
  locale: string,
): Sheet[] {
  const t = i18n.getFixedT(locale, 'finance', 'export');
  const money = (minor: number) => fromMinorUnits(minor, data.currency);
  const name = (value: unknown) =>
    translate(value as Translatable | null, locale) ?? '';

  const categories = new Map(data.categories.map((c) => [c.id, c]));
  const categoryName = (id: string | null) => {
    const category = id ? categories.get(id) : undefined;
    return category ? name(category.name) : '';
  };
  const groupName = (id: string | null) =>
    categoryName((id ? categories.get(id)?.parentId : null) ?? null);

  const expenseRows: CellValue[][] = data.expenses.map((e) => [
    e.receiptNumber,
    excelDate(e.date),
    excelDate(e.paidOn),
    t(`value.${e.type}`),
    e.description,
    e.vendor,
    groupName(e.categoryId),
    categoryName(e.categoryId),
    e.paidByName ?? t('value.eventFunds'),
    money(e.amount),
    money(e.type === 'REFUND' ? -e.amount : e.amount),
    data.currency,
    e.originalAmount !== null && e.originalCurrency
      ? fromMinorUnits(e.originalAmount, e.originalCurrency)
      : null,
    e.originalCurrency,
    e.files.length,
  ]);

  const expenseTotals = computeCategoryTotals(data.expenses);
  const incomeTotals = summarizeIncome(data.incomes).incomeByCategory;
  const byGroupAndCategory = (a: CellValue[], b: CellValue[]) =>
    String(a[1]).localeCompare(String(b[1])) ||
    String(a[2]).localeCompare(String(b[2]));
  const categoryLabel = (id: string | null) =>
    id ? categoryName(id) : t('value.uncategorized');

  // Each amount column holds one kind only, so no cell changes meaning by row.
  const categoryRows: CellValue[][] = [
    ...expenseTotals
      .map((total): CellValue[] => [
        t('value.kind.EXPENSE'),
        groupName(total.categoryId),
        categoryLabel(total.categoryId),
        money(total.expenses),
        money(total.refunds),
        money(total.total),
        null,
        null,
        total.count,
      ])
      .sort(byGroupAndCategory),
    ...incomeTotals
      .map((total): CellValue[] => [
        t('value.kind.INCOME'),
        groupName(total.categoryId),
        categoryLabel(total.categoryId),
        null,
        null,
        null,
        money(total.received),
        money(total.expected),
        total.count,
      ])
      .sort(byGroupAndCategory),
  ];
  const sum = <T>(totals: T[], pick: (total: T) => number) =>
    money(totals.reduce((acc, total) => acc + pick(total), 0));

  const feeSheets: Sheet[] = data.fees ? [feeSheet(data.fees, t, money)] : [];

  return [
    {
      name: t('sheet.expenses'),
      columns: [
        { header: t('column.receiptNumber'), width: 10 },
        { header: t('column.receiptDate'), width: 14, numFmt: DATE },
        { header: t('column.paidOn'), width: 12, numFmt: DATE },
        { header: t('column.type'), width: 12 },
        { header: t('column.description'), width: 32 },
        { header: t('column.vendor'), width: 22 },
        { header: t('column.group'), width: 18 },
        { header: t('column.category'), width: 18 },
        { header: t('column.paidBy'), width: 22 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.net'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.originalAmount'), width: 14, numFmt: MONEY },
        { header: t('column.originalCurrency'), width: 9 },
        { header: t('column.files'), width: 8 },
      ],
      rows: expenseRows,
    },
    {
      name: t('sheet.payouts'),
      columns: [
        { header: t('column.number'), width: 8 },
        { header: t('column.paidOn'), width: 12, numFmt: DATE },
        { header: t('column.direction'), width: 14 },
        { header: t('column.person'), width: 24 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.note'), width: 32 },
        { header: t('column.bankAccountHolder'), width: 24 },
        { header: t('column.iban'), width: 30 },
        { header: t('column.bic'), width: 13 },
      ],
      rows: data.payouts.map((p) => [
        `${data.payoutNumberPrefix}${p.number.toString()}`,
        excelDate(p.paidOn),
        t(`value.${p.direction}`),
        p.recipientName,
        money(p.amount),
        data.currency,
        p.note,
        p.bankAccountHolder,
        p.bankIban ? formatIban(p.bankIban) : null,
        p.bankBic,
      ]),
    },
    {
      name: t('sheet.income'),
      columns: [
        { header: t('column.number'), width: 8 },
        { header: t('column.receivedOn'), width: 12, numFmt: DATE },
        { header: t('column.status'), width: 12 },
        { header: t('column.description'), width: 32 },
        { header: t('column.payer'), width: 22 },
        { header: t('column.group'), width: 18 },
        { header: t('column.category'), width: 18 },
        { header: t('column.amount'), width: 12, numFmt: MONEY },
        { header: t('column.currency'), width: 9 },
        { header: t('column.originalAmount'), width: 14, numFmt: MONEY },
        { header: t('column.originalCurrency'), width: 9 },
        { header: t('column.files'), width: 8 },
      ],
      rows: data.incomes.map((i) => [
        `${data.incomeNumberPrefix}${i.number.toString()}`,
        excelDate(i.receivedOn),
        t(i.receivedOn ? 'value.received' : 'value.expected'),
        i.description,
        i.payerName,
        groupName(i.categoryId),
        categoryName(i.categoryId),
        money(i.amount),
        data.currency,
        i.originalAmount !== null && i.originalCurrency
          ? fromMinorUnits(i.originalAmount, i.originalCurrency)
          : null,
        i.originalCurrency,
        i.files.length,
      ]),
    },
    ...feeSheets,
    {
      name: t('sheet.categories'),
      columns: [
        { header: t('column.kind'), width: 16 },
        { header: t('column.group'), width: 20 },
        { header: t('column.category'), width: 20 },
        { header: t('column.expenses'), width: 12, numFmt: MONEY },
        { header: t('column.refunds'), width: 12, numFmt: MONEY },
        { header: t('column.netExpenses'), width: 14, numFmt: MONEY },
        { header: t('column.received'), width: 12, numFmt: MONEY },
        { header: t('column.expected'), width: 12, numFmt: MONEY },
        { header: t('column.entries'), width: 9 },
      ],
      rows: categoryRows,
      footer: [
        [
          t('value.total'),
          null,
          null,
          sum(expenseTotals, (total) => total.expenses),
          sum(expenseTotals, (total) => total.refunds),
          sum(expenseTotals, (total) => total.total),
          sum(incomeTotals, (total) => total.received),
          sum(incomeTotals, (total) => total.expected),
          data.expenses.length + data.incomes.length,
        ],
      ],
    },
  ];
}

/**
 * Registration fees: a row per payment and per refund, so the sheet adds up
 * to what the event kept. Fees of deleted registrations have no reference.
 */
function feeSheet(
  fees: FeeExportPayment[],
  t: (key: string) => string,
  money: (minor: number) => number,
): Sheet {
  const rows = fees.flatMap((payment): CellValue[][] => {
    const reference = payment.registration?.paymentReference ?? null;

    return [
      [
        reference,
        excelDate(payment.paidOn),
        t('value.PAYMENT'),
        payment.payerName,
        t(`value.${payment.method}`),
        money(payment.amount),
        money(payment.amount),
        payment.currency,
        payment.note,
      ],
      ...payment.refunds.map((refund): CellValue[] => [
        reference,
        excelDate(refund.refundedOn),
        t('value.FEE_REFUND'),
        payment.payerName,
        t(`value.${payment.method}`),
        money(refund.amount),
        money(-refund.amount),
        payment.currency,
        refund.reason,
      ]),
    ];
  });

  return {
    name: t('sheet.fees'),
    columns: [
      { header: t('column.reference'), width: 12 },
      { header: t('column.date'), width: 12, numFmt: DATE },
      { header: t('column.type'), width: 12 },
      { header: t('column.payer'), width: 24 },
      { header: t('column.method'), width: 14 },
      { header: t('column.amount'), width: 12, numFmt: MONEY },
      { header: t('column.net'), width: 12, numFmt: MONEY },
      { header: t('column.currency'), width: 9 },
      { header: t('column.note'), width: 32 },
    ],
    rows,
  };
}

/**
 * A receipt's folder in the grouped ZIP: its category's group, or `null`
 * (the root) when it has no group.
 */
export function receiptGroupFolder(
  categories: Pick<FinanceCategory, 'id' | 'parentId' | 'name'>[],
  locale: string,
): (expense: { categoryId: string | null }) => string | null {
  const byId = new Map(categories.map((c) => [c.id, c]));

  return ({ categoryId }) => {
    const parentId = categoryId ? byId.get(categoryId)?.parentId : null;
    const group = parentId ? byId.get(parentId) : undefined;
    if (!group) {
      return null;
    }
    return zipPathSegment(translate(group.name, locale) ?? '', group.id);
  };
}

/**
 * Receipt files named by receipt number, as written on the paper: `017.jpg`,
 * and `017-2.jpg` for a receipt's further pages, optionally inside a folder.
 */
export function receiptFileNames<
  E extends { receiptNumber: number; files: { originalName: string }[] },
>(
  expenses: E[],
  folder?: (expense: E) => string | null,
): { file: E['files'][number]; name: string }[] {
  const width = Math.max(
    3,
    ...expenses.map((e) => e.receiptNumber.toString().length),
  );

  return expenses.flatMap((expense) => {
    const name = folder?.(expense);
    const prefix = name ? `${name}/` : '';
    return expense.files.map((file, index) => {
      const extension = /\.[a-z0-9]{1,8}$/i.exec(file.originalName)?.[0] ?? '';
      const number = expense.receiptNumber.toString().padStart(width, '0');
      const suffix = index === 0 ? '' : `-${(index + 1).toString()}`;
      return {
        file,
        name: `${prefix}${number}${suffix}${extension.toLowerCase()}`,
      };
    });
  });
}

export function exportFileName(locale: string, extension: string): string {
  const base = i18n.getFixedT(locale, 'finance', 'export')('file');
  return `${base}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}
