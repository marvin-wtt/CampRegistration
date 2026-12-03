import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import type { Expense, Payout } from '@camp-registration/common/entities';
import { payerKey, recipientKey } from '@camp-registration/common/utils';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import { useFinanceStore } from '@/stores/finance-store';

/**
 * The payout statements that list this receipt, as `P3, P5`: by default the
 * current ones, which an edit would make outdated.
 */
export function statementLabels(
  expenseId: string,
  payouts: readonly Payout[] | undefined,
  { includeOutdated = false }: { includeOutdated?: boolean } = {},
): string {
  return (payouts ?? [])
    .filter(
      (p) =>
        (includeOutdated || !p.outdated) &&
        p.statementExpenseIds.includes(expenseId),
    )
    .map((p) => p.label)
    .join(', ');
}

type StatementFields =
  'type' | 'amount' | 'paidOn' | 'paidByUserId' | 'paidByName';

/**
 * The current statements an edit would make outdated: those listing the
 * receipt whose figures change or that it leaves, and those of the payer it
 * now joins. Older statements list paid receipts only.
 */
function affectedStatementLabels(
  before: Expense,
  after: Pick<Expense, StatementFields>,
  payouts: readonly Payout[] | undefined,
): string {
  const figuresChanged =
    before.type !== after.type || before.amount !== after.amount;
  const affects = (p: Payout) => {
    const listed = p.statementExpenseIds.includes(before.id);
    const belongs =
      recipientKey(p) === payerKey(after) &&
      before.receiptNumber <= p.statementReceiptsUpTo &&
      (after.paidOn !== null || p.statementIncludesUnpaid);
    return listed ? !belongs || figuresChanged : belongs;
  };

  return (payouts ?? [])
    .filter((p) => !p.outdated && affects(p))
    .map((p) => p.label)
    .join(', ');
}

/** Asks before an edit makes statements outdated; resolves whether to go on. */
export function useConfirmStatementChange() {
  const quasar = useQuasar();
  const { t } = useI18n({ useScope: 'global' });
  const financeStore = useFinanceStore();

  return (
    before: Expense,
    after: Pick<Expense, StatementFields>,
  ): Promise<boolean> => {
    const labels = affectedStatementLabels(before, after, financeStore.payouts);
    if (!labels) {
      return Promise.resolve(true);
    }

    return new Promise((resolve) => {
      quasar
        .dialog({
          component: ConfirmDialog,
          componentProps: {
            title: t('finance.capture.onStatement.title', {
              number: before.receiptNumber,
            }),
            message: t('finance.capture.onStatement.message', { labels }),
            okLabel: t('finance.capture.onStatement.ok'),
          },
        })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false));
    });
  };
}

/** The delete confirmation, naming the statements it would make outdated. */
export function useExpenseDeleteMessage() {
  const { t } = useI18n({ useScope: 'global' });
  const financeStore = useFinanceStore();

  return (expense: Expense): string => {
    const labels = statementLabels(expense.id, financeStore.payouts);
    return labels
      ? `${t('finance.delete.message')} ${t('finance.delete.onStatement', { labels })}`
      : t('finance.delete.message');
  };
}
