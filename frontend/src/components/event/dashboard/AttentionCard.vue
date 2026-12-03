<template>
  <q-card
    flat
    class="attention-card"
    :class="{
      'attention-card--active': !loading && items.length > 0,
      'attention-card--empty': !loading && items.length === 0,
    }"
  >
    <q-card-section>
      <dashboard-card-header
        :icon="
          !loading && items.length === 0 ? 'task_alt' : 'notification_important'
        "
        :tone="loading ? 'primary' : items.length > 0 ? 'warning' : 'positive'"
        :title="t('title')"
      >
        <template #caption>
          <q-skeleton
            v-if="loading"
            type="text"
            width="40%"
          />
          <template v-else-if="items.length === 0">{{ t('empty') }}</template>
          <template v-else>{{ t('summary', items.length) }}</template>
        </template>
      </dashboard-card-header>
    </q-card-section>

    <q-card-section
      v-if="loading"
      class="attention-section"
    >
      <q-skeleton
        v-for="width in ['70%', '55%']"
        :key="width"
        type="text"
        :width="width"
      />
    </q-card-section>
    <q-card-section
      v-else-if="items.length > 0"
      class="attention-section"
    >
      <div class="attention-list">
        <button
          v-for="item in items"
          :key="item.key"
          type="button"
          class="attention-item"
          :data-test="`dashboard-attention-${item.key}`"
          @click="goToItem(item)"
        >
          <q-icon
            :name="item.icon"
            size="20px"
            class="attention-item__icon"
          />
          <span class="attention-item__label">{{ item.label }}</span>
          <span class="attention-item__count">{{ item.count }}</span>
          <q-icon
            name="chevron_right"
            size="18px"
            class="attention-item__chevron"
          />
        </button>
      </div>
    </q-card-section>
  </q-card>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import DashboardCardHeader from '@/components/event/dashboard/DashboardCardHeader.vue';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useEventFilesStore } from '@/stores/event-files-store';
import { useEventStatistics } from '@/composables/eventStatistics';
import { useFinanceStore } from '@/stores/finance-store';
import { useFeeStore } from '@/stores/fee-store';
import { isOwing } from '@/utils/registrationFee';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import type { EventPhase } from '@/composables/eventPhase';
import {
  LOCAL_TEMPLATE_AGE,
  LOCAL_TEMPLATE_MISSING,
  LOCAL_TEMPLATE_PENDING,
  LOCAL_TEMPLATE_WAITLISTED,
} from '@/components/event/table/localTableTemplates';

// Issues the app detects on its own; tasks people create live in TasksCard.
// The flags say which features the manager can see.
const {
  phase,
  loading = false,
  registrations = false,
  files = false,
  rooms = false,
  fees: showFees = false,
  finances = false,
} = defineProps<{
  phase: EventPhase;
  loading?: boolean;
  registrations?: boolean;
  files?: boolean;
  rooms?: boolean;
  /** Sees every expense, and the finance summary. */
  finances?: boolean;
  /** Sees registration fees. */
  fees?: boolean;
}>();

const { t } = useI18n();
const router = useRouter();
const eventDetailsStore = useEventDetailsStore();
const eventFilesStore = useEventFilesStore();
const financeStore = useFinanceStore();
const feeStore = useFeeStore();
const stats = useEventStatistics();
const helper = useRegistrationHelper();

interface AttentionItem {
  key: string;
  label: string;
  count: number;
  icon: string;
  // Deep-links into the participants table via a hidden local template…
  template?: string;
  // …or navigates to another management route…
  route?: string;
  query?: Record<string, string>;
  // …or scrolls to a section of this page.
  anchor?: string;
}

const items = computed<AttentionItem[]>(() => {
  const participants = stats.participants.value;
  const event = eventDetailsStore.data;
  const running = phase === 'running';
  const feesShown = !!showFees;
  const fees = feeStore.registrations ?? [];

  const missingInfo = participants.filter(
    (r) => !helper.email(r) || !helper.fullName(r),
  ).length;

  const ageOutOfRange = participants.filter((r) => {
    const age = helper.age(r);
    if (age == null || event == null) {
      return false;
    }
    return age < event.minAge || age > event.maxAge;
  }).length;

  // Only nags once rooms are in use: plenty of events house no one.
  const accepted = stats.registrations.value.filter(
    (r) => r.status === 'ACCEPTED',
  );
  const withoutRoom = accepted.some((r) => r.room)
    ? accepted.filter((r) => !r.room).length
    : 0;

  const items: (AttentionItem & { shown: boolean })[] = [
    {
      key: 'pending',
      label: t('item.pending'),
      count: stats.counts.value.pending,
      icon: 'hourglass_top',
      template: LOCAL_TEMPLATE_PENDING,
      shown: registrations,
    },
    {
      // Counted per group, so a free place only counts for its own group's
      // waiting list.
      key: 'waitlist',
      label: t('item.waitlist'),
      count: stats.placeSplit.value.reserved,
      icon: 'move_up',
      template: LOCAL_TEMPLATE_WAITLISTED,
      shown: registrations,
    },
    {
      key: 'rooms',
      label: t('item.rooms'),
      count: withoutRoom,
      icon: 'bed',
      route: 'management.event.room-planner',
      shown: running && registrations && rooms,
    },
    {
      key: 'missing',
      label: t('item.missing'),
      count: missingInfo,
      icon: 'contact_mail',
      template: LOCAL_TEMPLATE_MISSING,
      shown: registrations,
    },
    {
      key: 'age',
      label: t('item.age'),
      count: ageOutOfRange,
      icon: 'cake',
      template: LOCAL_TEMPLATE_AGE,
      shown: registrations,
    },
    {
      // The setup checklist covers files while setting up.
      key: 'files',
      label: t('item.files'),
      count: eventFilesStore.missingFilesCount,
      icon: 'upload_file',
      route: 'management.event.settings.files',
      shown: files && phase !== 'setup',
    },
    {
      // Their amounts count already; the bookkeeping needs the paper.
      key: 'receipts',
      label: t('item.receipts'),
      count: financeStore.summary?.receiptsPending.length ?? 0,
      icon: 'receipt_long',
      route: 'management.event.finances',
      query: { tab: 'expenses', pending: 'true' },
      shown: finances && phase === 'wrapUp',
    },
    {
      // Due whatever the phase: a bill paid late can cost a fee.
      key: 'unpaidInvoices',
      label: t('item.unpaidInvoices'),
      count: financeStore.summary?.receiptsUnpaid.length ?? 0,
      icon: 'schedule',
      route: 'management.event.finances',
      query: { tab: 'expenses', unpaid: 'true' },
      shown: finances,
    },
    {
      // Paid twice or too much: there is money to give back.
      key: 'feesOverpaid',
      label: t('item.feesOverpaid'),
      count: fees.filter((fee) => fee.balance.overpaid > 0).length,
      icon: 'currency_exchange',
      route: 'management.event.finances',
      query: { tab: 'income', view: 'fees', fees: 'overpaid' },
      shown: feesShown && phase !== 'setup',
    },
    {
      // Before the event, reminders are the organizer's own mails.
      key: 'feesOwing',
      label: t('item.feesOwing'),
      count: fees.filter(isOwing).length,
      icon: 'request_quote',
      route: 'management.event.finances',
      query: { tab: 'income', view: 'fees', fees: 'owing' },
      shown: feesShown && (running || phase === 'wrapUp'),
    },
  ];

  return items.filter((item) => item.shown && item.count > 0);
});

function goToItem(item: AttentionItem) {
  if (item.template) {
    void router.push({
      name: 'management.event.participants',
      query: { template: item.template },
    });
    return;
  }
  if (item.route) {
    void router.push({
      name: item.route,
      ...(item.query ? { query: item.query } : {}),
    });
    return;
  }
  if (item.anchor) {
    document
      .getElementById(item.anchor)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}
</script>

<style scoped>
.attention-card {
  border-radius: 28px;
  background: var(--md3-surface-container);
}

/* Needs attention: a warning outline, like the settings cards' danger one. */
.attention-card--active {
  outline: 1px solid color-mix(in srgb, var(--md3-warning) 45%, transparent);
  outline-offset: -1px;
}

.attention-section {
  padding-top: 0;
}

.attention-list {
  display: grid;
  gap: 6px;
}

.attention-item {
  display: flex;
  min-width: 0;
  min-height: 48px;
  align-items: center;
  gap: 12px;
  padding: 8px 8px 8px 12px;
  color: var(--md3-on-surface);
  font: inherit;
  text-align: left;
  cursor: pointer;
  background: color-mix(in srgb, var(--md3-warning) 8%, var(--md3-surface));
  border: none;
  border-radius: 12px;
  transition: background 0.18s ease;
}

.attention-item:hover {
  background: var(--md3-surface-container-high);
}

.attention-item:focus-visible {
  background: var(--md3-surface-container-high);
  outline: 2px solid var(--md3-warning);
  outline-offset: -2px;
}

.attention-item__icon {
  color: var(--md3-warning);
}

.attention-item__label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 0.875rem;
  font-weight: 500;
}

.attention-item__count {
  min-width: 24px;
  padding: 2px 8px;
  color: var(--md3-on-warning-container);
  font-size: 0.8125rem;
  font-weight: 700;
  text-align: center;
  background: var(--md3-warning-container);
  border-radius: 999px;
}

.attention-item__chevron {
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Needs attention'
empty: 'Nothing needs your attention'
summary: '{n} item to check | {n} items to check'
item:
  pending: 'Pending confirmations'
  waitlist: 'Free places for the waiting list'
  rooms: 'Without a room'
  missing: 'Missing contact details'
  age: 'Age outside event range'
  files: 'Missing files'
  receipts: 'Missing receipts'
  unpaidInvoices: 'Invoices to pay'
  feesOverpaid: 'Fees paid too much'
  feesOwing: 'Fees still open'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Prüfen'
empty: 'Nichts zu prüfen'
summary: '{n} Punkt zu prüfen | {n} Punkte zu prüfen'
item:
  pending: 'Ausstehende Bestätigungen'
  waitlist: 'Freie Plätze für die Warteliste'
  rooms: 'Ohne Zimmer'
  missing: 'Fehlende Kontaktdaten'
  age: 'Alter außerhalb des Bereichs'
  files: 'Fehlende Dateien'
  receipts: 'Fehlende Belege'
  unpaidInvoices: 'Offene Rechnungen'
  feesOverpaid: 'Zu viel gezahlte Beiträge'
  feesOwing: 'Offene Beiträge'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'À vérifier'
empty: 'Rien à vérifier'
summary: '{n} point à vérifier | {n} points à vérifier'
item:
  pending: 'Confirmations en attente'
  waitlist: 'Places libres pour la liste d’attente'
  rooms: 'Sans chambre'
  missing: 'Coordonnées manquantes'
  age: 'Âge hors de la plage'
  files: 'Fichiers manquants'
  receipts: 'Justificatifs manquants'
  unpaidInvoices: 'Factures à payer'
  feesOverpaid: 'Frais trop payés'
  feesOwing: 'Frais encore dus'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Do sprawdzenia'
empty: 'Nic do sprawdzenia'
summary: '{n} sprawa do sprawdzenia | {n} sprawy do sprawdzenia'
item:
  pending: 'Oczekujące potwierdzenia'
  waitlist: 'Wolne miejsca dla listy oczekujących'
  rooms: 'Bez pokoju'
  missing: 'Brakujące dane kontaktowe'
  age: 'Wiek poza zakresem'
  files: 'Brakujące pliki'
  receipts: 'Brakujące paragony'
  unpaidInvoices: 'Faktury do zapłaty'
  feesOverpaid: 'Nadpłacone opłaty'
  feesOwing: 'Nieopłacone opłaty'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Ke kontrole'
empty: 'Nic ke kontrole'
summary: '{n} položka ke kontrole | {n} položky ke kontrole'
item:
  pending: 'Čekající potvrzení'
  waitlist: 'Volná místa pro čekací listinu'
  rooms: 'Bez pokoje'
  missing: 'Chybějící kontaktní údaje'
  age: 'Věk mimo rozsah'
  files: 'Chybějící soubory'
  receipts: 'Chybějící doklady'
  unpaidInvoices: 'Faktury k zaplacení'
  feesOverpaid: 'Přeplacené poplatky'
  feesOwing: 'Nezaplacené poplatky'
</i18n>
