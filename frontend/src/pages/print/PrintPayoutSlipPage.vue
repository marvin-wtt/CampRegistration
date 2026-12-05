<template>
  <q-page class="print-page">
    <div
      v-if="error"
      class="q-pa-md"
    >
      <q-banner
        rounded
        class="bg-negative text-white"
      >
        {{ error }}
      </q-banner>
    </div>

    <article
      v-else-if="data"
      class="print-sheet slip"
    >
      <!-- Page 1 is everything to check, pay and sign; the receipts follow. -->
      <div class="slip-overview">
        <!-- Laid out like an invoice: issuer and title left, reference data right. -->
        <header class="slip-header">
          <div>
            <div class="slip-label slip-organizer">{{ data.organizer }}</div>
            <h1 class="slip-title">
              {{ data.direction === 'OUT' ? t('titleOut') : t('titleIn') }}
            </h1>
            <div class="slip-event">{{ data.eventName }}</div>
          </div>
          <dl class="slip-meta">
            <dt>{{ t('number') }}</dt>
            <dd class="slip-meta-number mono">{{ data.label }}</dd>
            <dt>{{ t('date') }}</dt>
            <dd>{{ data.createdOn }}</dd>
            <template v-if="data.createdByName">
              <dt>{{ t('createdBy') }}</dt>
              <dd>{{ data.createdByName }}</dd>
            </template>
          </dl>
        </header>

        <!-- What goes into online banking: who, where, what for, how much. -->
        <section
          class="slip-payment"
          :class="{ 'slip-payment--done': data.paidOn }"
        >
          <div class="slip-party">
            <div class="slip-label">
              {{ data.direction === 'OUT' ? t('payee') : t('person') }}
            </div>
            <div class="slip-party-name">{{ data.recipientName }}</div>
            <!-- Blank lines are filled in by hand when not recorded. -->
            <dl class="slip-fields">
              <template v-if="data.direction === 'OUT'">
                <dt>{{ t('bankHolder') }}</dt>
                <dd :class="{ 'slip-blank': !data.bankAccount }">
                  {{ data.bankAccount?.holder }}
                </dd>
                <dt>{{ t('iban') }}</dt>
                <dd
                  class="mono"
                  :class="{ 'slip-blank': !data.bankAccount }"
                >
                  {{ data.bankAccount?.iban }}
                </dd>
                <template v-if="!data.bankAccount || data.bankAccount.bic">
                  <dt>{{ t('bic') }}</dt>
                  <dd
                    class="mono"
                    :class="{ 'slip-blank': !data.bankAccount }"
                  >
                    {{ data.bankAccount?.bic }}
                  </dd>
                </template>
              </template>
              <dt>{{ t('reference') }}</dt>
              <dd>{{ reference }}</dd>
            </dl>
          </div>
          <!-- Once paid it turns grey, so nobody pays it a second time. -->
          <div class="slip-due">
            <div class="slip-label slip-due-label">{{ transferLabel }}</div>
            <div class="slip-due-amount num">{{ transferAmount }}</div>
          </div>
        </section>

        <p
          v-if="data.note"
          class="slip-note"
        >
          <span class="slip-label">{{ t('note') }}</span>
          {{ data.note }}
        </p>

        <!-- One right edge for every amount, as on a bank statement. -->
        <section v-if="calculation.length > 0">
          <h2 class="slip-section-title">{{ t('calculation') }}</h2>
          <table class="slip-calc">
            <tbody>
              <tr
                v-for="line in calculation"
                :key="line.label"
                :class="`slip-calc--${line.kind}`"
              >
                <td>{{ line.label }}</td>
                <td class="num">{{ line.amount }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <p class="slip-hint">
          {{
            data.expenses.length > 0 ? t('receiptsOnNextPage') : t('noExpenses')
          }}
        </p>

        <section class="slip-confirmation">
          <h2 class="slip-section-title">{{ t('declaration') }}</h2>
          <p class="slip-declaration">{{ data.declaration }}</p>

          <!-- Date and signature side by side, as on any form. -->
          <div class="slip-sign-row">
            <div class="slip-sign-field">
              <div class="slip-sign-value">{{ data.signedAt }}</div>
              <div class="slip-sign-caption">{{ t('date') }}</div>
            </div>
            <div class="slip-sign-field">
              <svg
                v-if="data.signature"
                :viewBox="`0 0 ${SIGNATURE_VIEWBOX.width} ${SIGNATURE_VIEWBOX.height}`"
                class="slip-sign-value slip-signature-image"
                role="img"
                :aria-label="t('signature', { name: data.recipientName })"
              >
                <path :d="data.signature" />
              </svg>
              <div
                v-else
                class="slip-sign-value"
              />
              <div class="slip-sign-caption">
                {{ t('signature', { name: data.recipientName }) }}
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- Starts a new page; repeats who and which slip, should it get separated. -->
      <section
        v-if="data.expenses.length > 0"
        class="slip-receipts"
      >
        <header class="slip-receipts-header">
          <div class="slip-label">
            {{ data.organizer }} · {{ data.eventName }}
          </div>
          <div class="slip-receipts-heading">
            <h2 class="slip-receipts-title">{{ t('receipts') }}</h2>
            <span class="slip-receipts-ref">
              {{ t('number') }} <span class="mono">{{ data.label }}</span> ·
              {{ data.recipientName }}
            </span>
          </div>
        </header>
        <table class="slip-table">
          <thead>
            <tr>
              <th class="col-number">{{ t('receipt') }}</th>
              <th class="col-date">{{ t('date') }}</th>
              <th>{{ t('description') }}</th>
              <th class="num">{{ t('amount') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="expense in data.expenses"
              :key="expense.number"
            >
              <td class="mono">{{ expense.number }}</td>
              <td>{{ expense.date }}</td>
              <td>{{ expense.description }}</td>
              <td class="num">{{ expense.amount }}</td>
            </tr>
          </tbody>
          <!-- Statements frozen before the breakdown have no sum. -->
          <tfoot v-if="data.breakdown">
            <tr>
              <td colspan="3">{{ data.breakdown.receipts.label }}</td>
              <td class="num">{{ data.breakdown.receipts.amount }}</td>
            </tr>
          </tfoot>
        </table>
      </section>
    </article>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  SIGNATURE_VIEWBOX,
  type PayoutStatementLine,
} from '@inscriva/common/entities';
import { usePrintPage, waitForStableLayout } from '@/composables/printPage';
import type { PrintPayoutSlipPayload } from '@/components/event/finances/printPayoutSlip';
import {
  cssString,
  PAGE_COUNTER,
  pageRule,
  usePageStyle,
} from '@/utils/printMarginBoxes';

interface CalculationLine extends PayoutStatementLine {
  kind: 'item' | 'sum' | 'total' | 'remaining' | 'after';
}

const i18n = useI18n();

const { payload: data, error } = usePrintPage<PrintPayoutSlipPayload>({
  messagePrefix: 'PRINT_PAYOUT',
  prepare: () => waitForStableLayout(),
});

// Every page names its slip, should the sheets get separated.
usePageStyle(
  computed<string>(() =>
    pageRule({
      'bottom-left': data.value
        ? cssString(`${data.value.label} · ${data.value.recipientName}`)
        : '""',
      'bottom-right': PAGE_COUNTER,
    }),
  ),
);

// The amount itself, without the statement's sign for the direction.
const transferAmount = computed(
  () => data.value?.totals.at(-1)?.amount.replace(/^[−+]/, '') ?? '',
);

const transferLabel = computed(() => {
  if (!data.value) {
    return '';
  }
  const { direction, paidOn } = data.value;
  if (paidOn) {
    return t(direction === 'OUT' ? 'paidOutOn' : 'repaidOn', { date: paidOn });
  }
  return t(direction === 'OUT' ? 'toTransfer' : 'toRepay');
});

// SEPA allows 140 characters; the event name gives way first.
const REFERENCE_MAX = 140;

/**
 * What the recipient later reads on their bank statement: what the money is,
 * the slip to look it up by, and the event.
 */
const reference = computed(() => {
  if (!data.value) {
    return '';
  }
  const { direction, label, eventName } = data.value;
  const prefix = `${t(direction === 'OUT' ? 'titleOut' : 'lineIn')} ${label}`;
  const room = REFERENCE_MAX - prefix.length - 2;
  if (!eventName || room < 1) {
    return prefix;
  }
  // Cut plainly: banks may reject characters outside the SEPA set, like "…".
  return `${prefix}, ${eventName.slice(0, room).trimEnd()}`;
});

/**
 * Only the lines that say something: a subtotal only when something follows
 * it, and nothing at all when it would just repeat the amount due.
 */
const calculation = computed<CalculationLine[]>(() => {
  if (!data.value) {
    return [];
  }
  const { breakdown, totals, balanceAfter, direction } = data.value;

  // Statements frozen before the breakdown existed.
  if (!breakdown) {
    return [
      ...totals.slice(0, -1).map((line) => ({
        ...line,
        kind: line.strong ? ('sum' as const) : ('item' as const),
      })),
      {
        label: t(direction === 'OUT' ? 'lineOut' : 'lineIn'),
        amount: totals.at(-1)?.amount ?? '',
        kind: 'total',
      },
      { ...balanceAfter, kind: 'after' },
    ];
  }

  const { categories, receipts, earlier, open, payout, remaining } = breakdown;
  const between = earlier.length > 0 || open !== null;
  if (categories.length === 0 && !between) {
    return [];
  }

  return [
    ...categories.map((line) => ({ ...line, kind: 'item' as const })),
    ...(categories.length === 0
      ? [{ ...receipts, kind: 'item' as const }]
      : between
        ? [{ ...receipts, kind: 'sum' as const }]
        : []),
    ...earlier.map((line) => ({ ...line, kind: 'item' as const })),
    ...(open ? [{ ...open, kind: 'sum' as const }] : []),
    { ...payout, kind: remaining ? ('item' as const) : ('total' as const) },
    ...(remaining ? [{ ...remaining, kind: 'remaining' as const }] : []),
  ];
});

// The whole sheet speaks the frozen statement's language, not the reader's.
function t(key: string, named: Record<string, unknown> = {}): string {
  return data.value
    ? i18n.t(key, named, { locale: data.value.locale })
    : i18n.t(key, named);
}
</script>

<style scoped>
/* Paper is white: the light theme's tokens. Colour stays sparse, since every
   organization prints this sheet. */
.slip {
  --slip-accent: var(--md3-primary--light);
  --slip-text: var(--md3-on-surface--light);
  --slip-muted: var(--md3-on-surface-variant--light);
  --slip-line: var(--md3-outline-variant--light);
  --slip-tint: var(--md3-surface-container-low--light);
  --slip-warning-soft: var(--md3-warning-container--light);
  --slip-on-warning-soft: var(--md3-on-warning-container--light);

  color: var(--slip-text);
  font-size: 10pt;
  line-height: 1.45;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}

.slip-overview {
  display: flex;
  flex-direction: column;
  gap: 8mm;
  break-inside: avoid;
  page-break-inside: avoid;
}

.slip-label {
  font-size: 7.5pt;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--slip-muted);
}

.slip-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 10mm;
  padding-bottom: 5mm;
  border-bottom: 1px solid var(--slip-line);
}

.slip-organizer {
  color: var(--slip-accent);
}

.slip-title {
  margin: 1.5mm 0 0;
  font-size: 22pt;
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.slip-event {
  margin-top: 1mm;
  font-size: 10.5pt;
  color: var(--slip-muted);
}

.slip-meta {
  display: grid;
  grid-template-columns: max-content max-content;
  gap: 1mm 5mm;
  align-items: baseline;
  margin: 0;
  font-size: 9pt;
}

.slip-meta dt {
  color: var(--slip-muted);
}

.slip-meta dd {
  margin: 0;
  text-align: right;
}

.slip-meta .slip-meta-number {
  font-size: 12pt;
  font-weight: 700;
}

/* Two panes in one frame: the party left, what is due right. */
.slip-payment {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 70mm;
  border: 1px solid var(--slip-line);
  border-radius: 3mm;
  overflow: hidden;
}

.slip-party {
  padding: 5mm 6mm;
}

.slip-party-name {
  margin-top: 1mm;
  font-size: 13pt;
  font-weight: 500;
}

.slip-fields {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 1.5mm 5mm;
  /*
   * Labels align with a value's first line. A blank line has no text, so its
   * baseline is synthesized from its bottom edge and the label sits on the line.
   */
  align-items: baseline;
  margin: 4mm 0 0;
  font-size: 9.5pt;
}

.slip-fields dt {
  color: var(--slip-muted);
  font-size: 8.5pt;
}

.slip-fields dd {
  margin: 0;
  overflow-wrap: anywhere;
}

/* Room to write by hand. */
.slip-fields .slip-blank {
  min-height: 6mm;
  border-bottom: 1px solid var(--slip-muted);
}

.slip-due {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-end;
  gap: 1mm;
  padding: 5mm 6mm;
  background: var(--slip-tint);
  border-left: 1px solid var(--slip-line);
  text-align: right;
}

.slip-due-label {
  color: var(--slip-accent);
}

.slip-due-amount {
  font-size: 24pt;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

/* Paid: still readable, but nothing invites a second transfer. */
.slip-payment--done .slip-due-label,
.slip-payment--done .slip-due-amount {
  color: var(--slip-muted);
}

.slip-note {
  margin: 0;
  font-size: 9.5pt;
}

.slip-note .slip-label {
  margin-right: 2mm;
}

/* A heading never ends a page. */
.slip-section-title {
  break-after: avoid;
  page-break-after: avoid;
  margin: 0 0 1.5mm;
  font-size: 7.5pt;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--slip-accent);
}

.slip-calc {
  width: 100%;
  border-collapse: collapse;
}

.slip-calc td {
  padding: 1.8mm 0;
  border-bottom: 1px solid var(--slip-line);
}

.slip-calc--sum td {
  border-top: 1px solid var(--slip-muted);
  font-weight: 500;
}

.slip-calc--total td {
  padding-top: 2.2mm;
  border-top: 1.5px solid var(--slip-text);
  border-bottom: none;
  font-size: 11pt;
  font-weight: 700;
}

/* The exception that must not be missed; the shadows bleed the background
   past the text, so the amount keeps the shared right edge. */
.slip-calc--remaining td {
  border-bottom: none;
  font-weight: 700;
  background: var(--slip-warning-soft);
  color: var(--slip-on-warning-soft);
}

.slip-calc--remaining td:first-child {
  box-shadow: -3mm 0 0 var(--slip-warning-soft);
}

.slip-calc--remaining td:last-child {
  box-shadow: 3mm 0 0 var(--slip-warning-soft);
}

.slip-calc--after td {
  border-bottom: none;
  color: var(--slip-muted);
}

.slip-hint {
  margin: -4mm 0 0;
  font-size: 8.5pt;
  color: var(--slip-muted);
}

.slip-confirmation {
  margin-top: 4mm;
}

.slip-declaration {
  margin: 0;
  font-size: 9.5pt;
  line-height: 1.55;
}

.slip-sign-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 12mm;
  margin-top: 6mm;
}

/* Both fields share one height, so their lines run level. */
.slip-sign-value {
  display: flex;
  align-items: flex-end;
  width: 100%;
  height: 22mm;
  padding-bottom: 1.5mm;
  box-sizing: border-box;
}

.slip-signature-image {
  display: block;
  padding-bottom: 0;
}

.slip-signature-image path {
  fill: none;
  stroke: var(--slip-text);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.slip-sign-caption {
  padding-top: 1.5mm;
  border-top: 1px solid var(--slip-text);
  font-size: 8.5pt;
  color: var(--slip-muted);
}

/* Page 2 onwards: the receipts. */
.slip-receipts {
  break-before: page;
  page-break-before: always;
}

.slip-receipts-header {
  margin-bottom: 5mm;
  padding-bottom: 4mm;
  border-bottom: 1px solid var(--slip-line);
}

.slip-receipts-heading {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8mm;
  margin-top: 1.5mm;
}

.slip-receipts-title {
  margin: 0;
  font-size: 16pt;
  font-weight: 500;
}

.slip-receipts-ref {
  color: var(--slip-muted);
  white-space: nowrap;
}

.slip-table {
  width: 100%;
  border-collapse: collapse;
}

.slip-table th {
  padding: 0 0 2mm;
  text-align: left;
  font-size: 7.5pt;
  font-weight: 500;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--slip-muted);
  border-bottom: 1px solid var(--slip-muted);
}

.slip-table td {
  padding: 1.8mm 0;
  border-bottom: 1px solid var(--slip-line);
  vertical-align: top;
}

.slip-table td + td,
.slip-table th + th {
  padding-left: 4mm;
}

/* Rows never split; the column headings repeat on each page. */
.slip-table thead {
  display: table-header-group;
}

.slip-table tr {
  break-inside: avoid;
  page-break-inside: avoid;
}

.slip-table tfoot td {
  padding-top: 2.2mm;
  border-top: 1.5px solid var(--slip-text);
  border-bottom: none;
  font-weight: 700;
}

/* The sum shows once, under the last row. */
.slip-table tfoot {
  display: table-row-group;
}

.col-number {
  width: 16mm;
}

.col-date {
  width: 26mm;
}

.num {
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.mono {
  font-family: 'Roboto Mono', ui-monospace, monospace;
}
</style>

<i18n lang="yaml" locale="en">
titleOut: 'Reimbursement statement'
titleIn: 'Receipt for money returned'
number: 'No.'
payee: 'Payee'
person: 'Person'
createdBy: 'Created by'
note: 'Note'
receipts: 'Receipts'
receipt: 'Receipt'
date: 'Date'
description: 'Description'
amount: 'Amount'
receiptsOnNextPage: 'The individual receipts are listed from page 2 onwards.'
calculation: 'Calculation'
lineOut: 'Payout'
lineIn: 'Repayment'
toTransfer: 'To transfer'
toRepay: 'To be repaid'
paidOutOn: 'Paid out on {date}'
repaidOn: 'Repaid on {date}'
reference: 'Reference'
noExpenses: 'No receipts recorded for this person.'
declaration: 'Declaration'
signature: 'Signature of {name}'
bankHolder: 'Account holder'
iban: 'IBAN'
bic: 'BIC'
</i18n>

<i18n lang="yaml" locale="de">
titleOut: 'Auslagenerstattung'
titleIn: 'Quittung über zurückgezahltes Geld'
number: 'Nr.'
payee: 'Zahlungsempfänger'
person: 'Person'
createdBy: 'Erstellt von'
note: 'Notiz'
receipts: 'Belege'
receipt: 'Beleg'
date: 'Datum'
description: 'Beschreibung'
amount: 'Betrag'
receiptsOnNextPage: 'Die einzelnen Belege sind ab Seite 2 aufgeführt.'
calculation: 'Berechnung'
lineOut: 'Auszahlung'
lineIn: 'Rückzahlung'
toTransfer: 'Zu überweisen'
toRepay: 'Zurückzuzahlen'
paidOutOn: 'Ausgezahlt am {date}'
repaidOn: 'Zurückgezahlt am {date}'
reference: 'Verwendungszweck'
noExpenses: 'Für diese Person sind keine Belege erfasst.'
declaration: 'Erklärung'
signature: 'Unterschrift von {name}'
bankHolder: 'Kontoinhaber'
iban: 'IBAN'
bic: 'BIC'
</i18n>

<i18n lang="yaml" locale="fr">
titleOut: 'Note de remboursement'
titleIn: "Reçu d'argent restitué"
number: 'N°'
payee: 'Bénéficiaire'
person: 'Personne'
createdBy: 'Établi par'
note: 'Note'
receipts: 'Justificatifs'
receipt: 'Justificatif'
date: 'Date'
description: 'Description'
amount: 'Montant'
receiptsOnNextPage: 'Le détail des justificatifs figure à partir de la page 2.'
calculation: 'Calcul'
lineOut: 'Versement'
lineIn: 'Remboursement'
toTransfer: 'À virer'
toRepay: 'À rembourser'
paidOutOn: 'Versé le {date}'
repaidOn: 'Remboursé le {date}'
reference: 'Référence'
noExpenses: 'Aucun justificatif enregistré pour cette personne.'
declaration: 'Déclaration'
signature: 'Signature de {name}'
bankHolder: 'Titulaire du compte'
iban: 'IBAN'
bic: 'BIC'
</i18n>

<i18n lang="yaml" locale="pl">
titleOut: 'Rozliczenie wydatków'
titleIn: 'Pokwitowanie zwrotu pieniędzy'
number: 'Nr'
payee: 'Odbiorca'
person: 'Osoba'
createdBy: 'Utworzył(a)'
note: 'Notatka'
receipts: 'Paragony'
receipt: 'Paragon'
date: 'Data'
description: 'Opis'
amount: 'Kwota'
receiptsOnNextPage: 'Poszczególne paragony wymieniono od strony 2.'
calculation: 'Wyliczenie'
lineOut: 'Wypłata'
lineIn: 'Zwrot'
toTransfer: 'Do przelewu'
toRepay: 'Do zwrotu'
paidOutOn: 'Wypłacono {date}'
repaidOn: 'Zwrócono {date}'
reference: 'Tytuł przelewu'
noExpenses: 'Brak paragonów zapisanych dla tej osoby.'
declaration: 'Oświadczenie'
signature: 'Podpis: {name}'
bankHolder: 'Właściciel rachunku'
iban: 'IBAN'
bic: 'BIC'
</i18n>

<i18n lang="yaml" locale="cs">
titleOut: 'Vyúčtování výdajů'
titleIn: 'Potvrzení o vrácených penězích'
number: 'Č.'
payee: 'Příjemce'
person: 'Osoba'
createdBy: 'Vytvořil(a)'
note: 'Poznámka'
receipts: 'Doklady'
receipt: 'Doklad'
date: 'Datum'
description: 'Popis'
amount: 'Částka'
receiptsOnNextPage: 'Jednotlivé doklady jsou uvedeny od strany 2.'
calculation: 'Výpočet'
lineOut: 'Výplata'
lineIn: 'Vrácení'
toTransfer: 'K převodu'
toRepay: 'K vrácení'
paidOutOn: 'Vyplaceno {date}'
repaidOn: 'Vráceno {date}'
reference: 'Zpráva pro příjemce'
noExpenses: 'Pro tuto osobu nejsou zaznamenány žádné doklady.'
declaration: 'Prohlášení'
signature: 'Podpis: {name}'
bankHolder: 'Majitel účtu'
iban: 'IBAN'
bic: 'BIC'
</i18n>
