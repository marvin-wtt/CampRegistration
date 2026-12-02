import { describe, expect, it, vi } from 'vitest';
import { reactive, ref } from 'vue';
import type { Expense } from '@camp-registration/common/entities';
import { useExpenseFilters } from './expenseFilters';

const query = reactive<Record<string, string | null>>({});
vi.mock('@/composables/useRouteQueryParams', () => ({
  useRouteQueryParams: () => ({
    getStringQueryParam: (key: string) => query[key],
    getBooleanQueryParam: (key: string) => query[key] === 'true',
    setQueryParams: (values: Record<string, string | null>) =>
      Object.assign(query, values),
  }),
}));
vi.mock('@/stores/finance-store', () => ({
  useFinanceStore: () => ({
    display: { flagMissingCategories: false },
    isMissingCategory: () => false,
  }),
}));
vi.mock('@/composables/objectTranslation', () => ({
  useObjectTranslation: () => ({ to: (v: string) => v }),
}));
vi.mock('@/composables/financeFormat', () => ({
  groupCategories: () => [],
  useFinanceFormat: () => ({ payerName: () => 'Me' }),
}));

describe('missing receipt file filter', () => {
  it('appears for missing files, stays removable at zero while active, and resets', () => {
    const expenses = ref<Expense[]>([]);
    const filters = useExpenseFilters(expenses, []);
    const missing = () =>
      filters.flags.value.find((flag) => flag.key === 'noFile')!;
    expect(missing().shown).toBe(false);
    expenses.value = [{ date: '2026-11-30', files: [] } as unknown as Expense];
    expect(missing().shown).toBe(true);
    query.noFile = 'true';
    expenses.value = [];
    expect(missing().shown).toBe(true);
    expect(missing().active).toBe(true);
    filters.reset();
    expect(missing().shown).toBe(false);
    expect(filters.active.value).toEqual([]);
  });

  it('matches expenses with any of the active flags', () => {
    const noFile = { date: '2026-11-30', files: [] } as unknown as Expense;
    const fine = { date: '2026-11-30', files: [{}] } as unknown as Expense;
    const filters = useExpenseFilters([noFile, fine], []);
    expect(filters.openCount.value).toBe(1);
    query.noFile = 'true';
    query.unpaid = 'true';
    expect(filters.filtered.value).toEqual([noFile]);
    filters.reset();
    expect(filters.filtered.value).toEqual([noFile, fine]);
  });

  it('does not flag an undated receipt as a missing file', () => {
    const filters = useExpenseFilters(
      [{ date: null, files: [] } as unknown as Expense],
      [],
    );
    expect(
      filters.flags.value.find((flag) => flag.key === 'noFile')?.shown,
    ).toBe(false);
  });
});
