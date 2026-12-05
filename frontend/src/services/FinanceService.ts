import type { RecordView } from '@inscriva/common/permissions';
import type {
  Expense,
  FinanceCategory,
  FinanceCategoryCreateData,
  FinanceCategoryKind,
  FinanceCategoryOrderData,
  FinanceCategoryUpdateData,
  ExpenseCreateData,
  ExpenseQuery,
  ExpenseUpdateData,
  FinanceBalance,
  FinanceParties,
  FinancePartyLinkData,
  FinancePartyLinkResult,
  FinanceSettings,
  FinanceSettingsUpdateData,
  FinanceSummary,
  Income,
  IncomeCreateData,
  IncomeUpdateData,
  Payout,
  PayoutCreateData,
  PayoutSignatureData,
  PayoutUpdateData,
} from '@inscriva/common/entities';
import { api } from '@/services/api';

export function useFinanceService() {
  async function fetchFinanceCategories(
    eventId: string,
    kind: FinanceCategoryKind = 'EXPENSE',
  ): Promise<FinanceCategory[]> {
    const response = await api.get(`events/${eventId}/finance-categories/`, {
      params: { kind },
    });

    return response?.data?.data;
  }

  async function createFinanceCategory(
    eventId: string,
    data: FinanceCategoryCreateData,
  ): Promise<FinanceCategory> {
    const response = await api.post(
      `events/${eventId}/finance-categories/`,
      data,
    );

    return response?.data?.data;
  }

  async function updateFinanceCategory(
    eventId: string,
    categoryId: string,
    data: FinanceCategoryUpdateData,
  ): Promise<FinanceCategory> {
    const response = await api.patch(
      `events/${eventId}/finance-categories/${categoryId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function orderFinanceCategories(
    eventId: string,
    data: FinanceCategoryOrderData,
    kind: FinanceCategoryKind = 'EXPENSE',
  ): Promise<FinanceCategory[]> {
    const response = await api.put(
      `events/${eventId}/finance-categories/order/`,
      data,
      { params: { kind } },
    );

    return response?.data?.data;
  }

  async function deleteFinanceCategory(
    eventId: string,
    categoryId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/finance-categories/${categoryId}/`);
  }

  async function fetchExpenses(
    eventId: string,
    query?: ExpenseQuery,
  ): Promise<Expense[]> {
    const response = await api.get(`events/${eventId}/expenses/`, {
      params: query,
    });

    return response?.data?.data;
  }

  async function fetchExpense(
    eventId: string,
    expenseId: string,
  ): Promise<Expense> {
    const response = await api.get(`events/${eventId}/expenses/${expenseId}/`);

    return response?.data?.data;
  }

  async function createExpense(
    eventId: string,
    data: ExpenseCreateData,
  ): Promise<Expense> {
    const response = await api.post(`events/${eventId}/expenses/`, data);

    return response?.data?.data;
  }

  async function updateExpense(
    eventId: string,
    expenseId: string,
    data: ExpenseUpdateData,
  ): Promise<Expense> {
    const response = await api.patch(
      `events/${eventId}/expenses/${expenseId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deleteExpense(
    eventId: string,
    expenseId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/expenses/${expenseId}/`);
  }

  async function fetchIncomes(eventId: string): Promise<Income[]> {
    const response = await api.get(`events/${eventId}/incomes/`);

    return response?.data?.data;
  }

  async function fetchIncome(
    eventId: string,
    incomeId: string,
  ): Promise<Income> {
    const response = await api.get(`events/${eventId}/incomes/${incomeId}/`);

    return response?.data?.data;
  }

  async function createIncome(
    eventId: string,
    data: IncomeCreateData,
  ): Promise<Income> {
    const response = await api.post(`events/${eventId}/incomes/`, data);

    return response?.data?.data;
  }

  async function updateIncome(
    eventId: string,
    incomeId: string,
    data: IncomeUpdateData,
  ): Promise<Income> {
    const response = await api.patch(
      `events/${eventId}/incomes/${incomeId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function deleteIncome(
    eventId: string,
    incomeId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/incomes/${incomeId}/`);
  }

  async function fetchPayouts(
    eventId: string,
    view: RecordView,
  ): Promise<Payout[]> {
    const response = await api.get(`events/${eventId}/payouts/`, {
      params: { view },
    });

    return response?.data?.data;
  }

  async function createPayout(
    eventId: string,
    data: PayoutCreateData,
  ): Promise<Payout> {
    const response = await api.post(`events/${eventId}/payouts/`, data);

    return response?.data?.data;
  }

  async function updatePayout(
    eventId: string,
    payoutId: string,
    data: PayoutUpdateData,
  ): Promise<Payout> {
    const response = await api.patch(
      `events/${eventId}/payouts/${payoutId}/`,
      data,
    );

    return response?.data?.data;
  }

  async function signPayout(
    eventId: string,
    payoutId: string,
    data: PayoutSignatureData,
  ): Promise<Payout> {
    const response = await api.put(
      `events/${eventId}/payouts/${payoutId}/signature/`,
      data,
    );

    return response?.data?.data;
  }

  async function unsignPayout(
    eventId: string,
    payoutId: string,
  ): Promise<Payout> {
    const response = await api.delete(
      `events/${eventId}/payouts/${payoutId}/signature/`,
    );

    return response?.data?.data;
  }

  /** Replaces it with a new payout on the current statement. */
  async function regeneratePayout(
    eventId: string,
    payoutId: string,
  ): Promise<Payout> {
    const response = await api.post(
      `events/${eventId}/payouts/${payoutId}/regenerate/`,
    );

    return response?.data?.data;
  }

  async function deletePayout(
    eventId: string,
    payoutId: string,
  ): Promise<void> {
    await api.delete(`events/${eventId}/payouts/${payoutId}/`);
  }

  async function fetchFinanceBalances(
    eventId: string,
    view: RecordView,
  ): Promise<FinanceBalance[]> {
    const response = await api.get(`events/${eventId}/finances/balances/`, {
      params: { view },
    });

    return response?.data?.data;
  }

  async function fetchFinanceSummary(eventId: string): Promise<FinanceSummary> {
    const response = await api.get(`events/${eventId}/finances/summary/`);

    return response?.data?.data;
  }

  async function linkFinanceParty(
    eventId: string,
    data: FinancePartyLinkData,
  ): Promise<FinancePartyLinkResult> {
    const response = await api.post(
      `events/${eventId}/finances/parties/link/`,
      data,
    );

    return response?.data?.data;
  }

  async function fetchFinanceParties(eventId: string): Promise<FinanceParties> {
    const response = await api.get(`events/${eventId}/finances/parties/`);

    return response?.data?.data;
  }

  /** A download with the name the server gave it, if it gave one. */
  async function downloadFinanceFile(
    url: string,
  ): Promise<{ blob: Blob; filename: string | null }> {
    const response = await api.get(url, { responseType: 'blob' });
    const disposition = String(response.headers['content-disposition'] ?? '');
    const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);

    return {
      blob: response.data as Blob,
      filename: match?.[1] ? decodeURIComponent(match[1]) : null,
    };
  }

  function downloadFinanceExport(eventId: string, format: 'xlsx' | 'csv') {
    return downloadFinanceFile(
      `events/${eventId}/finances/export/?format=${format}`,
    );
  }

  function downloadFinanceReceipts(
    eventId: string,
    folders: 'none' | 'group' = 'none',
  ) {
    return downloadFinanceFile(
      `events/${eventId}/finances/receipts/?folders=${folders}`,
    );
  }

  async function fetchFinanceSettings(
    eventId: string,
  ): Promise<FinanceSettings> {
    const response = await api.get(`events/${eventId}/finances/settings/`);

    return response?.data?.data;
  }

  async function updateFinanceSettings(
    eventId: string,
    data: FinanceSettingsUpdateData,
  ): Promise<FinanceSettings> {
    const response = await api.patch(
      `events/${eventId}/finances/settings/`,
      data,
    );

    return response?.data?.data;
  }

  return {
    fetchFinanceCategories,
    createFinanceCategory,
    updateFinanceCategory,
    orderFinanceCategories,
    deleteFinanceCategory,
    fetchExpenses,
    fetchExpense,
    createExpense,
    updateExpense,
    deleteExpense,
    fetchIncomes,
    fetchIncome,
    createIncome,
    updateIncome,
    deleteIncome,
    fetchPayouts,
    createPayout,
    updatePayout,
    deletePayout,
    regeneratePayout,
    signPayout,
    unsignPayout,
    fetchFinanceBalances,
    fetchFinanceSummary,
    fetchFinanceParties,
    linkFinanceParty,
    fetchFinanceSettings,
    updateFinanceSettings,
    downloadFinanceExport,
    downloadFinanceReceipts,
  };
}
