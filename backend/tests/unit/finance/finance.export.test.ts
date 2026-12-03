import type { Translatable } from '@camp-registration/common/entities';
import { beforeAll, describe, expect, it } from 'vitest';
import { initI18n } from '#core/i18n/i18n.client';
import {
  buildFinanceSheets,
  type FinanceExportData,
  receiptFileNames,
  receiptGroupFolder,
} from '#app/finance/finance.export';
import { toCsv } from '#utils/spreadsheet';
import { zipPathSegment } from '#utils/zip';

describe('receiptFileNames', () => {
  it('names files by receipt number, further pages with a suffix', () => {
    const names = receiptFileNames([
      {
        receiptNumber: 17,
        files: [{ originalName: 'IMG_1.JPG' }, { originalName: 'IMG_2.jpg' }],
      },
      { receiptNumber: 3, files: [{ originalName: 'invoice.pdf' }] },
      { receiptNumber: 4, files: [] },
    ]).map((entry) => entry.name);

    expect(names).toEqual(['017.jpg', '017-2.jpg', '003.pdf']);
  });

  it('pads to the widest number so files sort in order', () => {
    const names = receiptFileNames([
      { receiptNumber: 1200, files: [{ originalName: 'a.png' }] },
      { receiptNumber: 7, files: [{ originalName: 'noextension' }] },
    ]).map((entry) => entry.name);

    expect(names).toEqual(['1200.png', '0007']);
  });
});

describe('receiptGroupFolder', () => {
  const categories: {
    id: string;
    parentId: string | null;
    name: Translatable;
  }[] = [
    { id: 'g', parentId: null, name: { en: 'Eligible', de: 'Förder/fähig' } },
    { id: 'food', parentId: 'g', name: { default: 'Food' } },
    { id: 'travel', parentId: null, name: { default: 'Travel' } },
  ];

  it('files receipts under their group, the rest in the root', () => {
    const folder = receiptGroupFolder(categories, 'de');
    const expenses = [
      {
        receiptNumber: 1,
        categoryId: 'food',
        files: [{ originalName: 'a.jpg' }],
      },
      {
        receiptNumber: 2,
        categoryId: 'travel',
        files: [{ originalName: 'b.pdf' }],
      },
      {
        receiptNumber: 3,
        categoryId: null,
        files: [{ originalName: 'c.png' }],
      },
    ];

    expect(receiptFileNames(expenses, folder).map((e) => e.name)).toEqual([
      'Förder fähig/001.jpg',
      '002.pdf',
      '003.png',
    ]);
  });
});

describe('zipPathSegment', () => {
  it('strips separators, reserved characters and trailing dots', () => {
    expect(zipPathSegment('a/b\\c:d*?"<>|e', 'x')).toBe('a b c d e');
    expect(zipPathSegment('Misc...', 'x')).toBe('Misc');
    expect(zipPathSegment(' .. ', 'x')).toBe('x');
    // Cut to 100 first, so the cut can't leave a trailing dot.
    expect(zipPathSegment(`${'a'.repeat(99)}.b`, 'x')).toBe('a'.repeat(99));
  });
});

describe('toCsv', () => {
  it('quotes what needs quoting and starts with a byte-order mark', () => {
    const csv = toCsv({
      name: 'Expenses',
      columns: [{ header: 'Description' }, { header: 'Amount' }],
      rows: [
        ['Pizza, drinks', 47.8],
        ['Said "thanks"', null],
      ],
    });

    expect(csv).toBe(
      '﻿Description,Amount\r\n"Pizza, drinks",47.8\r\n"Said ""thanks""",\r\n',
    );
  });

  it('writes dates as YYYY-MM-DD', () => {
    const csv = toCsv({
      name: 'x',
      columns: [{ header: 'Date' }],
      rows: [[new Date('2026-07-27T00:00:00Z')]],
    });

    expect(csv.split('\r\n')[1]).toBe('2026-07-27');
  });
});

describe('buildFinanceSheets', () => {
  beforeAll(async () => {
    await initI18n();
  });

  const category = (id: string, kind: string, name: string, parentId = null) =>
    ({
      id,
      kind,
      name: { default: name },
      parentId,
    }) as unknown as FinanceExportData['categories'][number];
  const expense = (overrides: object) =>
    ({
      receiptNumber: 1,
      date: '2026-07-20',
      paidOn: null,
      type: 'EXPENSE',
      amount: 1000,
      categoryId: null,
      files: [],
      originalAmount: null,
      ...overrides,
    }) as unknown as FinanceExportData['expenses'][number];
  const income = (overrides: object) =>
    ({
      number: 1,
      receivedOn: '2026-07-01',
      amount: 50000,
      categoryId: 'grant',
      files: [],
      originalAmount: null,
      ...overrides,
    }) as unknown as FinanceExportData['incomes'][number];

  const sheets = () =>
    buildFinanceSheets(
      {
        currency: 'EUR',
        payoutNumberPrefix: 'A',
        incomeNumberPrefix: 'E',
        categories: [
          category('food', 'EXPENSE', 'Food'),
          category('grant', 'INCOME', 'Grant'),
        ],
        expenses: [
          expense({ categoryId: 'food', amount: 3000 }),
          expense({ categoryId: 'food', type: 'REFUND', amount: 500 }),
        ],
        payouts: [],
        incomes: [income({}), income({ number: 2, receivedOn: null })],
      },
      'en-US',
    );

  it('lists income next to expenses, each in its own columns', () => {
    const categories = sheets().find((sheet) => sheet.name === 'Categories');

    expect(categories?.columns.map((column) => column.header)).toEqual([
      'Expense / income',
      'Group',
      'Category',
      'Expenses',
      'Refunds',
      'Expenses after refunds',
      'Received',
      'Promised',
      'Entries',
    ]);
    expect(categories?.rows).toEqual([
      ['Expense', '', 'Food', 30, 5, 25, null, null, 2],
      ['Income', '', 'Grant', null, null, null, 500, 500, 2],
    ]);
    expect(categories?.footer).toEqual([
      ['Total', null, null, 30, 5, 25, 500, 500, 4],
    ]);
  });

  it('exports every income entry on the income sheet', () => {
    const income = sheets().find((sheet) => sheet.name === 'Income');

    expect(income?.rows.map((row) => [row[0], row[2], row[7]])).toEqual([
      ['E1', 'Received', 500],
      ['E2', 'Promised', 500],
    ]);
  });
});
