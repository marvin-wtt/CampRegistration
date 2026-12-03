<template>
  <responsive-dialog
    ref="dialogRef"
    no-focus
    @hide="onDialogHide"
  >
    <dialog-card
      :title
      :subtitle="
        balance
          ? t('finance.payout.openBalance', { amount: money(balance.open) })
          : payout?.label
      "
      :icon="direction === 'OUT' ? 'payments' : 'savings'"
      @submit="submit"
      @cancel="onDialogCancel"
    >
      <div class="column no-wrap q-gutter-y-md">
        <!-- Frozen in the statement: shown, never edited. -->
        <div
          v-if="payout"
          class="frozen rounded-md q-pa-md column q-gutter-y-xs"
        >
          <div class="row items-center justify-between no-wrap">
            <span class="text-body1">
              {{ payout.recipientName }} ·
              {{
                payout.direction === 'OUT'
                  ? t('finance.payout.out')
                  : t('finance.payout.in')
              }}
            </span>
            <strong class="text-amount">
              {{ payout.direction === 'OUT' ? '−' : '+'
              }}{{ money(payout.amount) }}
            </strong>
          </div>
          <div class="text-caption text-on-surface-variant">
            {{ t('finance.payout.frozenHint') }}
          </div>
        </div>

        <div
          v-if="!payout"
          class="column q-gutter-y-xs"
        >
          <amount-input
            v-model="amount"
            :currency
            :label="t('finance.field.amount')"
            large
            data-test="payout-amount"
          />
          <div
            v-if="balance && !fills"
            class="text-caption text-on-surface-variant q-px-sm"
          >
            {{ t('finance.payout.prefillHint') }}
          </div>
          <!-- Shortcuts only: the amount decides, so a custom one never
               contradicts them. -->
          <template v-if="balance && fills">
            <div class="row q-gutter-xs">
              <q-chip
                v-for="fill in fills"
                :key="fill.key"
                clickable
                :icon="amount === fill.value ? 'check' : undefined"
                :color="
                  amount === fill.value
                    ? 'secondary-container'
                    : 'surface-container'
                "
                :text-color="
                  amount === fill.value
                    ? 'on-secondary-container'
                    : 'on-surface-variant'
                "
                :data-test="`payout-fill-${fill.key}`"
                @click="amount = fill.value"
              >
                {{ fill.label }}
              </q-chip>
            </div>
            <div
              class="text-caption text-on-surface-variant q-px-sm"
              data-test="payout-unpaid-coverage"
            >
              {{
                coversUnpaid
                  ? t('coversUnpaid', { name: balance.name })
                  : t('leavesUnpaid', { amount: money(balance.unpaid) })
              }}
            </div>
          </template>
        </div>

        <q-input
          v-model="note"
          :label="t('finance.field.note')"
          maxlength="255"
          autogrow
          outlined
          rounded
          hide-bottom-space
          data-test="payout-note"
        />
        <!-- Money handed back goes to the event's account, not theirs. -->
        <payout-bank-account-fields
          v-if="direction === 'OUT' && !(locked && bankAccount === null)"
          v-model="bankAccount"
          :default-holder="recipient.name ?? ''"
          :suggestion="lastBankAccount"
          :readonly="locked"
        />
        <!-- Money has moved or it hasn't: never a date ahead. -->
        <event-date-input
          v-model="paidOn"
          :label="t('finance.field.paidOn')"
          :hint="paidOn ? undefined : t('finance.payout.toPayHint')"
          :max="today"
          open-on-today
          clearable
          data-test="payout-paid-on"
        />

        <div
          v-if="after !== null"
          class="after-row rounded-md row items-center justify-between q-pa-md"
          :class="settledAfter ? 'after-row--settled' : ''"
        >
          <span>{{ t('finance.payout.balanceAfter') }}</span>
          <strong>
            {{ money(after) }}
            <template v-if="settledAfter"
              >· {{ t('finance.balance.settled') }}</template
            >
          </strong>
        </div>
      </div>

      <template #actions>
        <m-btn
          :label="t('finance.action.cancel')"
          text
          @click="onDialogCancel"
        />
        <m-btn
          :label="submitLabel"
          :loading="saving"
          color="primary"
          type="submit"
          data-test="payout-submit"
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type {
  FinanceBalance,
  Payout,
  PayoutBankAccount,
  PayoutDirection,
} from '@camp-registration/common/entities';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import AmountInput from '@/components/event/finances/AmountInput.vue';
import EventDateInput from '@/components/event/EventDateInput.vue';
import PayoutBankAccountFields from '@/components/event/finances/PayoutBankAccountFields.vue';
import {
  isBankAccountValid,
  sameBankAccount,
  useLastBankAccount,
} from '@/composables/payoutBankAccount';
import { useFinanceStore } from '@/stores/finance-store';
import { useFinanceFormat } from '@/composables/financeFormat';
import { formatLocalDate } from '@/utils/date';

const props = defineProps<{
  /** Pays out or receives against this balance. */
  balance?: FinanceBalance | undefined;
  direction?: PayoutDirection | undefined;
  /** Edits this payout instead. */
  payout?: Payout | undefined;
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

const { t } = useI18n();
const financeStore = useFinanceStore();
const { currency, money } = useFinanceFormat();

// Chosen by the balance card's button (pay out or receive): never switched here.
const direction = computed<PayoutDirection>(
  () => props.payout?.direction ?? props.direction ?? 'OUT',
);
// The card's person, like the direction: the balance after is theirs.
const recipient = computed(() =>
  props.payout
    ? {
        userId: props.payout.recipientUserId,
        name: props.payout.recipientName,
      }
    : {
        userId: props.balance?.userId ?? null,
        name: props.balance?.name ?? null,
      },
);
// Settling prefills what is open net of agreed payouts, leaving out the
// invoices not paid yet: usually paid out once they are paid.
const paidPart = computed(() =>
  props.balance ? props.balance.open - props.balance.unpaid : 0,
);
// An open amount as this payout's amount: none when it points the other way.
const toward = (open: number) =>
  Math.max(direction.value === 'OUT' ? open : -open, 0);
const amount = ref<number | null>(
  props.payout?.amount ?? (toward(paidPart.value) || null),
);

const fills = computed(() => {
  const balance = props.balance;
  if (!balance || balance.unpaid === 0 || props.payout) {
    return undefined;
  }
  return [
    { key: 'paid', label: t('fillPaid'), value: toward(paidPart.value) },
    { key: 'all', label: t('fillAll'), value: toward(balance.open) },
  ]
    .filter((fill) => fill.value > 0)
    .map((fill) => ({
      ...fill,
      label: `${fill.label} · ${money(fill.value)}`,
    }));
});
// Paying out more than the paid receipts covers unpaid invoices.
const coversUnpaid = computed(
  () =>
    direction.value === 'OUT' &&
    (props.balance?.unpaid ?? 0) > 0 &&
    (amount.value ?? 0) > paidPart.value,
);
// A payout is usually agreed and signed first and transferred later; money
// handed back is there right away.
const paidOn = ref<string | null>(
  props.payout
    ? props.payout.paidOn
    : props.direction === 'IN'
      ? formatLocalDate(new Date())
      : null,
);
const note = ref<string>(props.payout?.note ?? '');
const bankAccount = ref<PayoutBankAccount | null>(
  props.payout?.bankAccount ?? null,
);
// Offered behind "Add", never filled in unasked: none may mean cash.
const lastBankAccount = useLastBankAccount()(recipient.value);
// Signed on screen they stay; paid they stay unless unmarked in this save.
const locked = computed(
  () =>
    !!props.payout &&
    (props.payout.signature !== null ||
      (props.payout.paidOn !== null && paidOn.value !== null)),
);
const today = formatLocalDate(new Date());
const saving = ref(false);

const title = computed(() => {
  const name = recipient.value.name ?? '';
  if (props.payout) {
    return t('finance.payout.editTitle');
  }
  return direction.value === 'OUT'
    ? t('finance.payout.outTitle', { name })
    : t('finance.payout.inTitle', { name });
});

const submitLabel = computed(() =>
  props.payout
    ? t('finance.action.save')
    : direction.value === 'OUT'
      ? t('finance.action.payOut')
      : t('finance.action.receive'),
);

const after = computed<number | null>(() => {
  if (!props.balance || amount.value === null) {
    return null;
  }
  return direction.value === 'OUT'
    ? props.balance.open - amount.value
    : props.balance.open + amount.value;
});

const settledAfter = computed(() => after.value === 0);

async function submit() {
  if (!isBankAccountValid(bankAccount.value)) {
    return;
  }
  const existing = props.payout;
  if (existing) {
    const changed = !sameBankAccount(existing.bankAccount, bankAccount.value);
    await save(() =>
      financeStore.updatePayout(existing.id, {
        paidOn: paidOn.value,
        note: note.value.trim() || null,
        ...(changed ? { bankAccount: bankAccount.value } : {}),
      }),
    );
    return;
  }
  if (amount.value === null) {
    return;
  }

  const data = {
    recipientUserId: recipient.value.userId,
    recipientName: recipient.value.userId ? null : recipient.value.name,
    direction: direction.value,
    amount: amount.value,
    paidOn: paidOn.value,
    note: note.value.trim() || null,
    bankAccount: direction.value === 'OUT' ? bankAccount.value : null,
  };

  await save(() => financeStore.createPayout(data));
}

async function save(write: () => Promise<Payout>) {
  saving.value = true;
  try {
    onDialogOK(await write());
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.frozen {
  background: var(--md3-surface-container-high);
}

.after-row {
  background: var(--md3-surface-container-high);
}

.after-row--settled {
  background: var(--md3-positive-container);
  color: var(--md3-on-positive-container);
}
</style>

<i18n lang="yaml" locale="en">
fillPaid: 'Paid receipts'
fillAll: 'Including unpaid'
coversUnpaid: 'Covers invoices not paid yet. The statement marks them, and {name} confirms paying them.'
leavesUnpaid: 'Leaves out {amount} in invoices not paid yet: paid out once they are paid.'
</i18n>

<i18n lang="yaml" locale="de">
fillPaid: 'Bezahlte Belege'
fillAll: 'Mit offenen Rechnungen'
coversUnpaid: 'Deckt noch nicht bezahlte Rechnungen ab. Die Abrechnung markiert sie, und {name} bestätigt, sie zu bezahlen.'
leavesUnpaid: 'Lässt {amount} aus noch nicht bezahlten Rechnungen aus: werden ausgezahlt, sobald sie bezahlt sind.'
</i18n>

<i18n lang="yaml" locale="fr">
fillPaid: 'Justificatifs payés'
fillAll: 'Avec les factures à payer'
coversUnpaid: 'Couvre des factures pas encore payées. Le décompte les signale et {name} s’engage à les payer.'
leavesUnpaid: 'Laisse de côté {amount} de factures pas encore payées : remboursées une fois payées.'
</i18n>

<i18n lang="yaml" locale="pl">
fillPaid: 'Zapłacone dowody'
fillAll: 'Z niezapłaconymi fakturami'
coversUnpaid: 'Obejmuje jeszcze niezapłacone faktury. Rozliczenie je oznacza, a {name} potwierdza, że je opłaci.'
leavesUnpaid: 'Pomija {amount} z jeszcze niezapłaconych faktur: wypłacone po ich opłaceniu.'
</i18n>

<i18n lang="yaml" locale="cs">
fillPaid: 'Zaplacené doklady'
fillAll: 'Včetně nezaplacených faktur'
coversUnpaid: 'Pokrývá zatím nezaplacené faktury. Vyúčtování je označí a {name} potvrdí, že je zaplatí.'
leavesUnpaid: 'Vynechává {amount} ze zatím nezaplacených faktur: vyplatí se po zaplacení.'
</i18n>
