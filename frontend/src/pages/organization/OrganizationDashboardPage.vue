<template>
  <page-state-handler
    padding
    :error
    :loading="isLoading"
    class="row justify-center"
  >
    <div
      v-if="organization"
      class="dashboard-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="organization.name"
        :subtitle="t('subtitle')"
      >
        <template #actions>
          <q-chip
            square
            class="q-ma-none"
            :icon="statusIcon"
            :color="statusColors.color"
            :text-color="statusColors.textColor"
            :label="t(`status.${organization.verificationStatus}`)"
          />
          <m-btn
            v-if="canCreateEvent"
            :label="quasar.screen.gt.xs ? t('action.create_event') : undefined"
            :aria-label="t('action.create_event')"
            :round="quasar.screen.xs"
            icon="add"
            primary
            no-caps
            data-test="organization-create-event"
            @click="createEvent(organization.id)"
          />
        </template>
      </page-header>

      <!-- The one thing worth interrupting for: nothing this org makes reaches
           anyone until it is verified. A rejection carries the error role. -->
      <div
        v-if="organization.verificationStatus !== 'VERIFIED'"
        class="note rounded-lg"
        :class="
          rejected
            ? 'bg-error-container text-on-error-container'
            : 'bg-surface-container-high text-on-surface-variant'
        "
      >
        <q-icon
          :name="rejected ? 'gpp_bad' : 'gpp_maybe'"
          size="22px"
          class="note__icon"
        />
        <div class="col">
          <p class="text-body2 q-my-none">
            {{ t(`note.${organization.verificationStatus}`) }}
          </p>
          <!-- Cleared server-side whenever the status leaves REJECTED, so
               a note always belongs to the rejection on screen. -->
          <template v-if="organization.reviewNote">
            <div class="text-body2 text-weight-medium q-mt-sm">
              {{ t('note.reviewNote') }}
            </div>
            <p class="text-body2 q-my-none">{{ organization.reviewNote }}</p>
          </template>
        </div>
        <div
          v-if="canOrg('organization.edit')"
          class="note__actions"
        >
          <m-btn
            v-if="draft"
            :label="t('privacy.action')"
            :to="{ name: 'management.organization.privacy' }"
            text
            primary
            no-caps
            data-test="organization-draft-privacy"
          />
          <m-btn
            v-else
            :label="t('note.settings')"
            :to="{ name: 'management.organization.settings' }"
            :color="rejected ? 'on-error-container' : 'primary'"
            allow-color
            text
            no-caps
          />
          <m-btn
            v-if="rejected && !privacyNoticeMissing"
            :label="t('note.request')"
            error
            no-caps
            @click="requestReview"
          />
        </div>
      </div>

      <!-- Verification is refused while no privacy notice is published, so the
           overview names the missing step instead of leaving it to a rejection. -->
      <div
        v-if="privacyNoticeMissing && !draft"
        class="note bg-secondary-container text-on-secondary-container rounded-lg"
      >
        <q-icon
          name="privacy_tip"
          size="22px"
          class="note__icon"
        />
        <div class="col">
          <div class="text-body2 text-weight-medium">
            {{ t('privacy.title') }}
          </div>
          <p class="text-body2 q-my-none">{{ t('privacy.message') }}</p>
        </div>
        <m-btn
          :label="t('privacy.action')"
          :to="{ name: 'management.organization.privacy' }"
          text
          primary
          no-caps
          class="note__actions"
        />
      </div>

      <!-- Counts -->
      <div class="stat-grid">
        <q-item
          v-for="stat in stats"
          :key="stat.key"
          :clickable="!!stat.to"
          :to="stat.to ? { name: stat.to } : undefined"
          class="stat-tile bg-surface-container-low rounded-xl"
        >
          <q-item-section avatar>
            <q-avatar
              size="44px"
              font-size="22px"
              color="secondary-container"
              text-color="on-secondary-container"
              :icon="stat.icon"
            />
          </q-item-section>
          <q-item-section>
            <div class="text-h6 text-weight-bold">{{ stat.value }}</div>
            <div class="text-body2 text-on-surface-variant">
              {{ stat.label }}
            </div>
            <div
              v-if="stat.key === 'events' && stat.value === 0 && canCreateEvent"
            >
              <m-btn
                :label="t('action.create_first_event')"
                text
                primary
                no-caps
                class="q-mt-xs"
                data-test="organization-create-first-event"
                @click.stop.prevent="createEvent(organization.id)"
              />
            </div>
          </q-item-section>
          <q-item-section
            v-if="stat.to"
            side
          >
            <q-icon name="chevron_right" />
          </q-item-section>
        </q-item>
      </div>

      <retention-overview-card
        v-if="canOrg('organization.events.view')"
        :entries="retentionEntries"
        :loading="retentionLoading"
        :event-link="
          (entry) => ({
            name: 'management.event.dashboard',
            params: { eventId: entry.eventId },
          })
        "
      />
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { useOrganizationDetailsStore } from '@/stores/organization-details-store';
import { useOrganizationPermissions } from '@/composables/organizationPermissions';
import { useCreateEventFlow } from '@/composables/createEventFlow';
import { usePrivacyNoticeService } from '@/services/PrivacyNoticeService';
import { useRetentionService } from '@/services/RetentionService';
import RetentionOverviewCard from '@/components/retention/RetentionOverviewCard.vue';
import type { RetentionOverviewEntry } from '@camp-registration/common/privacy';

const { t } = useI18n();
const quasar = useQuasar();
const store = useOrganizationDetailsStore();
const { data: organization, isLoading, error } = storeToRefs(store);
const { canOrg, eventCreationOrganizationIds } = useOrganizationPermissions();
const { createEvent } = useCreateEventFlow();

// Matches the create flow's gate, which reads memberships only.
const canCreateEvent = computed(() =>
  eventCreationOrganizationIds.value.includes(organization.value?.id ?? ''),
);
const { fetchOrganizationNotice } = usePrivacyNoticeService();

// Null until the lookup answers, so the hint never flashes for an organization
// that has published one.
const privacyNoticePublished = ref<boolean | null>(null);

const privacyNoticeMissing = computed(
  () => privacyNoticePublished.value === false,
);

void store.fetchData();

// Keyed on the organization, not on the mount: the page is reused when the
// route switches to another organization.
watch(
  () => organization.value?.id,
  async (id) => {
    privacyNoticePublished.value = null;
    if (!id) {
      return;
    }

    try {
      const notice = await fetchOrganizationNotice(id);
      privacyNoticePublished.value = notice.publishedVersion !== null;
    } catch {
      // A hint, not a gate: if the lookup fails it simply stays hidden.
    }
  },
  { immediate: true },
);

const { fetchOrganizationRetention } = useRetentionService();
const retentionEntries = ref<RetentionOverviewEntry[]>([]);
const retentionLoading = ref(false);

watch(
  // It lists every event, which members without the event list can't see.
  () =>
    canOrg('organization.events.view') ? organization.value?.id : undefined,
  async (id) => {
    retentionEntries.value = [];
    if (!id) {
      return;
    }

    retentionLoading.value = true;
    try {
      retentionEntries.value = await fetchOrganizationRetention(id);
    } catch {
      // An overview, not a gate: if the lookup fails it stays empty.
    } finally {
      retentionLoading.value = false;
    }
  },
  { immediate: true },
);

const rejected = computed(
  () => organization.value?.verificationStatus === 'REJECTED',
);

// The status note already names the missing notice as the next step.
const draft = computed(
  () => organization.value?.verificationStatus === 'DRAFT',
);

function requestReview() {
  quasar
    .dialog({
      title: t('request.title'),
      message: t('request.message'),
      cancel: { color: 'primary', flat: true, rounded: true, noCaps: true },
      ok: {
        label: t('request.confirm'),
        color: 'primary',
        rounded: true,
        noCaps: true,
      },
    })
    .onOk(() => {
      void store.submitVerification();
    });
}

const statusIcon = computed(() => {
  const status = organization.value?.verificationStatus;
  if (status === 'VERIFIED') return 'verified';
  if (status === 'REJECTED') return 'gpp_bad';
  if (status === 'DRAFT') return 'edit_note';
  return 'schedule';
});

const statusColors = computed<{ color: string; textColor: string }>(() => {
  const status = organization.value?.verificationStatus;
  if (status === 'VERIFIED') {
    return { color: 'primary-container', textColor: 'on-primary-container' };
  }
  if (status === 'REJECTED') {
    return { color: 'error-container', textColor: 'on-error-container' };
  }
  return {
    color: 'surface-container-highest',
    textColor: 'on-surface-variant',
  };
});

interface Stat {
  key: string;
  icon: string;
  label: string;
  value: number;
  to?: string;
}

const stats = computed<Stat[]>(() => {
  const data = organization.value;
  if (!data) {
    return [];
  }

  return [
    {
      key: 'events',
      icon: 'holiday_village',
      label: t('stat.events'),
      value: data.ownedEvents,
      ...(canOrg('organization.events.view')
        ? { to: 'management.organization.events' }
        : {}),
    },
    {
      key: 'newsletters',
      icon: 'mail',
      label: t('stat.newsletters'),
      value: data.ownedNewsletters,
      ...(canOrg('organization.newsletters.view')
        ? { to: 'management.organization.newsletters' }
        : {}),
    },
  ];
});
</script>

<style scoped>
.dashboard-shell {
  max-width: 960px;
}

.note {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
}

.note__icon,
.note__actions {
  flex: none;
}

.note__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.stat-tile {
  padding: 16px;
}

/* On phones the actions drop under the text. */
@media (max-width: 599px) {
  .note {
    flex-wrap: wrap;
  }

  .note__actions {
    flex: 0 0 100%;
    justify-content: flex-end;
  }
}
</style>

<i18n lang="yaml" locale="en">
subtitle: 'Overview of this organization'
status:
  DRAFT: 'Not submitted'
  PENDING: 'Awaiting verification'
  VERIFIED: 'Verified'
  REJECTED: 'Not verified'
note:
  DRAFT: "This organization hasn't been submitted for verification yet. Publishing its privacy notice submits it. Until it is verified, events stay hidden and newsletters cannot send."
  PENDING: 'Events stay hidden and newsletters cannot send until this organization is verified.'
  REJECTED: 'This organization was not verified. Events stay hidden and newsletters cannot send. Correct the details, then request a new review.'
  reviewNote: 'Reviewer note'
  request: 'Request review'
  settings: 'Check settings'
request:
  title: 'Request a new review?'
  message: 'Make sure everything the reviewer flagged is corrected first. The organization goes back into the queue and stays hidden until it is verified.'
  confirm: 'Request review'
privacy:
  title: 'Privacy notice missing'
  message: 'This organization cannot be verified until its privacy notice is published. It is the baseline every event of this organization uses.'
  action: 'Set up'
action:
  create_event: 'Create event'
  create_first_event: 'Create your first event'
stat:
  events: 'Events'
  newsletters: 'Newsletters'
</i18n>

<i18n lang="yaml" locale="de">
subtitle: 'Überblick über diese Organisation'
status:
  DRAFT: 'Nicht eingereicht'
  PENDING: 'Verifizierung ausstehend'
  VERIFIED: 'Verifiziert'
  REJECTED: 'Nicht verifiziert'
note:
  DRAFT: 'Diese Organisation wurde noch nicht zur Verifizierung eingereicht. Mit dem Veröffentlichen ihres Datenschutzhinweises wird sie eingereicht. Bis zur Verifizierung bleiben Veranstaltungen verborgen und Newsletter können nicht versendet werden.'
  PENDING: 'Veranstaltungen bleiben verborgen und Newsletter können nicht senden, bis diese Organisation verifiziert ist.'
  REJECTED: 'Diese Organisation wurde nicht verifiziert. Veranstaltungen bleiben verborgen und Newsletter können nicht senden. Korrigiere die Angaben und fordere anschließend eine neue Prüfung an.'
  reviewNote: 'Hinweis der Prüfung'
  request: 'Prüfung anfordern'
  settings: 'Einstellungen prüfen'
request:
  title: 'Neue Prüfung anfordern?'
  message: 'Korrigiere zuerst alles, was die Prüfung beanstandet hat. Die Organisation kommt zurück in die Warteschlange und bleibt verborgen, bis sie verifiziert ist.'
  confirm: 'Prüfung anfordern'
privacy:
  title: 'Datenschutzerklärung fehlt'
  message: 'Diese Organisation kann erst verifiziert werden, wenn ihre Datenschutzerklärung veröffentlicht ist. Sie ist die Grundlage für jede Veranstaltung dieser Organisation.'
  action: 'Einrichten'
action:
  create_event: 'Veranstaltung erstellen'
  create_first_event: 'Erstelle deine erste Veranstaltung'
stat:
  events: 'Veranstaltungen'
  newsletters: 'Newsletter'
</i18n>

<i18n lang="yaml" locale="fr">
subtitle: 'Aperçu de cette organisation'
status:
  DRAFT: 'Non soumise'
  PENDING: 'Vérification en attente'
  VERIFIED: 'Vérifiée'
  REJECTED: 'Non vérifiée'
note:
  DRAFT: "Cette organisation n'a pas encore été soumise à la vérification. Publier sa politique de confidentialité la soumet. Tant qu'elle n'est pas vérifiée, les événements restent masqués et les newsletters ne peuvent pas être envoyées."
  PENDING: "Les événements restent masqués et les newsletters ne peuvent pas être envoyées tant que cette organisation n'est pas vérifiée."
  REJECTED: "Cette organisation n'a pas été vérifiée. Les événements restent masqués et les newsletters ne peuvent pas être envoyées. Corrige les informations, puis demande une nouvelle vérification."
  reviewNote: 'Note du vérificateur'
  request: 'Demander une vérification'
  settings: 'Vérifier les paramètres'
request:
  title: 'Demander une nouvelle vérification ?'
  message: "Corrige d'abord tout ce que le vérificateur a signalé. L'organisation retourne dans la file et reste masquée jusqu'à sa vérification."
  confirm: 'Demander'
privacy:
  title: 'Politique de confidentialité manquante'
  message: "Cette organisation ne peut pas être vérifiée tant que sa politique de confidentialité n'est pas publiée. Elle sert de base à chacun de ses événements."
  action: 'Configurer'
action:
  create_event: 'Créer un événement'
  create_first_event: 'Crée ton premier événement'
stat:
  events: 'Événements'
  newsletters: 'Newsletters'
</i18n>

<i18n lang="yaml" locale="pl">
subtitle: 'Przegląd tej organizacji'
status:
  DRAFT: 'Nie zgłoszono'
  PENDING: 'Oczekuje na weryfikację'
  VERIFIED: 'Zweryfikowana'
  REJECTED: 'Niezweryfikowana'
note:
  DRAFT: 'Ta organizacja nie została jeszcze zgłoszona do weryfikacji. Opublikowanie jej informacji o ochronie danych zgłasza ją. Do czasu weryfikacji wydarzenia pozostają ukryte, a newslettery nie mogą być wysyłane.'
  PENDING: 'Wydarzenia pozostają ukryte, a newslettery nie mogą być wysyłane, dopóki ta organizacja nie zostanie zweryfikowana.'
  REJECTED: 'Ta organizacja nie została zweryfikowana. Wydarzenia pozostają ukryte, a newslettery nie mogą być wysyłane. Popraw dane, a następnie poproś o ponowną weryfikację.'
  reviewNote: 'Uwaga weryfikatora'
  request: 'Poproś o weryfikację'
  settings: 'Sprawdź ustawienia'
request:
  title: 'Poprosić o ponowną weryfikację?'
  message: 'Najpierw popraw wszystko, co zgłosił weryfikator. Organizacja wraca do kolejki i pozostaje ukryta do czasu weryfikacji.'
  confirm: 'Poproś o weryfikację'
privacy:
  title: 'Brak informacji o ochronie danych'
  message: 'Tej organizacji nie można zweryfikować, dopóki nie opublikuje informacji o ochronie danych. Stanowi ona podstawę dla każdego wydarzenia tej organizacji.'
  action: 'Skonfiguruj'
action:
  create_event: 'Utwórz wydarzenie'
  create_first_event: 'Utwórz swoje pierwsze wydarzenie'
stat:
  events: 'Wydarzenia'
  newsletters: 'Newslettery'
</i18n>

<i18n lang="yaml" locale="cs">
subtitle: 'Přehled této organizace'
status:
  DRAFT: 'Neodesláno'
  PENDING: 'Čeká na ověření'
  VERIFIED: 'Ověřená'
  REJECTED: 'Neověřená'
note:
  DRAFT: 'Tato organizace ještě nebyla odeslána k ověření. Zveřejněním jejích informací o ochraně osobních údajů se odešle. Do ověření zůstanou akce skryté a newslettery nelze odesílat.'
  PENDING: 'Akce zůstávají skryté a newslettery nelze odesílat, dokud nebude tato organizace ověřena.'
  REJECTED: 'Tato organizace nebyla ověřena. Akce zůstávají skryté a newslettery nelze odesílat. Oprav údaje a poté požádej o nové ověření.'
  reviewNote: 'Poznámka ověřovatele'
  request: 'Požádat o ověření'
  settings: 'Zkontrolovat nastavení'
request:
  title: 'Požádat o nové ověření?'
  message: 'Nejdřív oprav vše, co ověřovatel vytkl. Organizace se vrátí do fronty a zůstane skrytá, dokud nebude ověřena.'
  confirm: 'Požádat o ověření'
privacy:
  title: 'Chybí zásady ochrany osobních údajů'
  message: 'Tuto organizaci nelze ověřit, dokud nezveřejní zásady ochrany osobních údajů. Jsou základem pro každou akci této organizace.'
  action: 'Nastavit'
action:
  create_event: 'Vytvořit akci'
  create_first_event: 'Vytvoř svou první akci'
stat:
  events: 'Akce'
  newsletters: 'Newslettery'
</i18n>
