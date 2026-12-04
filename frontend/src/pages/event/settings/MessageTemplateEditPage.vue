<template>
  <page-state-handler
    padding
    :error="pageError"
    :loading
    class="row justify-center"
  >
    <div
      class="templates-content column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('page.title')"
        :subtitle="t('page.description')"
      />

      <!-- One group at a time: its emails are usually written together, in
           the group's language. -->
      <m-btn-group
        v-if="groups.length > 1"
        connected
        class="group-switch self-start"
      >
        <m-btn
          v-for="group in groups"
          :key="group"
          class="q-btn--toggle"
          :class="{ 'q-btn--selected': group === activeGroup }"
          :aria-pressed="group === activeGroup"
          primary
          no-caps
          @click="selectedGroup = group"
        >
          <country-icon
            :country="group"
            class="group-flag q-mr-sm"
          />
          <span class="ellipsis">{{ countryName(group, locale) }}</span>
        </m-btn>
      </m-btn-group>

      <!-- A missing template means nothing is sent for that trigger. -->
      <q-card
        flat
        class="bg-surface-container rounded-xl q-pa-sm"
      >
        <q-list class="template-list">
          <q-item
            v-for="{ trigger, template } in rows"
            :key="trigger"
            :clickable="!!template"
            :aria-label="template ? t('action.edit') : undefined"
            class="template-row rounded-lg"
            @click="editTemplate(template)"
          >
            <q-item-section avatar>
              <q-avatar
                size="40px"
                font-size="20px"
                :icon="TEMPLATE_ICONS[trigger] ?? 'mail_outline'"
                :color="
                  template && !template.paused
                    ? 'secondary-container'
                    : 'surface-container-highest'
                "
                :text-color="
                  template && !template.paused
                    ? 'on-secondary-container'
                    : 'on-surface-variant'
                "
              />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-weight-medium">
                {{ t(`template.${trigger}.label`) }}
              </q-item-label>
              <q-item-label
                caption
                class="ellipsis"
              >
                <span
                  v-if="template?.paused"
                  class="row items-center no-wrap q-gutter-x-xs"
                >
                  <q-icon
                    name="pause_circle"
                    size="14px"
                  />
                  <span>{{ t('status.paused') }}</span>
                </span>
                <template v-else-if="template">
                  {{ subjectPreview(template.subject) }}
                </template>
                <span
                  v-else
                  class="row items-center no-wrap q-gutter-x-xs"
                >
                  <q-icon
                    name="block"
                    size="14px"
                  />
                  <span>{{ t('status.notSent') }}</span>
                </span>
              </q-item-label>
            </q-item-section>

            <q-item-section side>
              <m-btn
                v-if="
                  template?.id &&
                  (can('event.message_templates.edit') ||
                    can('event.message_templates.delete'))
                "
                :aria-label="t('action.menu')"
                icon="more_vert"
                text
                round
                size="sm"
                color="on-surface-variant"
                allow-color
                @click.stop
              >
                <q-menu>
                  <q-list style="min-width: 180px">
                    <q-item
                      v-if="can('event.message_templates.edit')"
                      clickable
                      v-close-popup
                      @click="editTemplate(template)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="edit"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{ t('action.edit') }}
                      </q-item-section>
                    </q-item>
                    <q-item
                      v-if="can('event.message_templates.edit')"
                      clickable
                      v-close-popup
                      @click="setPaused(template, !template.paused)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          :name="template.paused ? 'play_arrow' : 'pause'"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{
                          template.paused
                            ? t('action.resume')
                            : t('action.pause')
                        }}
                      </q-item-section>
                    </q-item>
                    <q-item
                      v-if="can('event.message_templates.delete')"
                      clickable
                      v-close-popup
                      class="text-error"
                      @click="deleteTemplate(template.id)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="delete"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{ t('action.delete') }}
                      </q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </m-btn>

              <m-btn
                v-else-if="
                  !template &&
                  activeGroup &&
                  can('event.message_templates.create')
                "
                :label="quasar.screen.xs ? undefined : t('action.add')"
                :aria-label="t('action.add')"
                :round="quasar.screen.xs"
                icon="add"
                tonal
                primary
                no-caps
                @click="addTemplate(trigger, activeGroup)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </div>
  </page-state-handler>
</template>

<script setup lang="ts">
import PageHeader from '@/components/common/PageHeader.vue';
import ConfirmDialog from '@/components/common/dialogs/ConfirmDialog.vue';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { MBtnGroup } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtnGroup';
import { useObjectTranslation } from '@/composables/objectTranslation';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { countryName } from '@/utils/countries';
import { useQuasar } from 'quasar';
import MessageEditDialog from '@/components/event/settings/emails/MessageEditDialog.vue';
import { useEventDetailsStore } from '@/stores/event-details-store';
import type { MessageTemplate } from '@camp-registration/common/entities';
import { useAPIService } from '@/services/APIService';
import { useResource, useRouteKey } from '@/composables/resource';
import { usePermissions } from '@/composables/permissions';
import { storeToRefs } from 'pinia';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';

const api = useAPIService();
const { data, isLoading, error, load, mutate } = useResource<MessageTemplate[]>(
  {
    key: useRouteKey('eventId'),
    fetch: (eventId) => api.fetchMessageTemplates(eventId),
  },
);

const quasar = useQuasar();
const { t, locale } = useI18n();
const eventDetailsStore = useEventDetailsStore();
const { data: event } = storeToRefs(eventDetailsStore);
const { can } = usePermissions();
const { to } = useObjectTranslation();

void Promise.allSettled([eventDetailsStore.fetchData(), load()]);

const TEMPLATE_ICONS: Record<string, string> = {
  registration_submitted: 'o_assignment_turned_in',
  registration_confirmed: 'check_circle',
  registration_waitlisted: 'hourglass_empty',
  registration_waitlist_accepted: 'verified_user',
  registration_updated: 'edit',
  registration_canceled: 'cancel',
  payment_received: 'o_payments',
};

const TEMPLATE_ORDER = [
  'registration_submitted',
  'registration_confirmed',
  'registration_waitlisted',
  'registration_waitlist_accepted',
  'registration_updated',
  'registration_canceled',
  'payment_received',
] as const;

const loading = computed<boolean>(() => {
  return isLoading.value || eventDetailsStore.isLoading;
});

const pageError = computed<string | null>(() => {
  return error.value ?? eventDetailsStore.error;
});

// The subject as recipients roughly see it: the event name filled in, other
// placeholders shortened.
function subjectPreview(subject: string): string {
  const eventName = to(event.value?.name);
  return subject
    .replace(/\{\{\s*event\.name\s*\}\}/g, eventName)
    .replace(/\{\{[^}]*\}\}/g, '…');
}

// An event's groups are its countries.
const groups = computed<string[]>(() => event.value?.countries ?? []);

// Only the explicit choice is stored; the first group is the default.
const selectedGroup = ref<string>();
const activeGroup = computed<string | undefined>(() =>
  selectedGroup.value && groups.value.includes(selectedGroup.value)
    ? selectedGroup.value
    : groups.value[0],
);

interface TemplateRow {
  trigger: string;
  template: MessageTemplate | undefined;
}

const rows = computed<TemplateRow[]>(() => {
  const values = data.value;
  const group = activeGroup.value;
  const confirmationMode = event.value?.confirmationMode;
  if (!values || !group || !confirmationMode) {
    return [];
  }

  return TEMPLATE_ORDER.filter(
    (trigger) =>
      confirmationMode === 'MANUAL' || trigger !== 'registration_submitted',
  ).map((trigger) => ({
    trigger,
    template: values.find(
      (template) => template.trigger === trigger && template.group === group,
    ),
  }));
});

function addTemplate(trigger: string, group: string) {
  const event = eventDetailsStore.data;
  if (!event) {
    throw new Error('No event details loaded!');
  }

  // Search for existing template for same trigger but different group
  const template = data.value?.find((template) => template.trigger === trigger);

  quasar.dialog({
    component: MessageEditDialog,
    componentProps: {
      name: t(`template.${trigger}.label`),
      description: t(`template.${trigger}.description`),
      icon: TEMPLATE_ICONS[trigger],
      trigger,
      group: groups.value.length > 1 ? group : undefined,
      form: event.form,
      subject: template?.subject ?? '',
      body: template?.body ?? '',
      attachments: template?.attachments,

      saveFn: async (message: {
        subject: string;
        body: string;
        attachmentIds: string[] | null;
      }) => {
        await mutate(
          'create',
          (eventId) =>
            api.createMessageTemplate(eventId, {
              trigger,
              group,
              subject: message.subject,
              body: message.body,
              attachmentIds: message.attachmentIds ?? undefined,
            }),
          { feedback: 'result', reload: true },
        );
      },
    },
  });
}

function editTemplate(template: MessageTemplate | undefined) {
  if (!template) {
    return;
  }

  const event = eventDetailsStore.data;
  if (!event) {
    return;
  }

  quasar.dialog({
    component: MessageEditDialog,
    componentProps: {
      name: t(`template.${template.trigger}.label`),
      description: t(`template.${template.trigger}.description`),
      icon: TEMPLATE_ICONS[template.trigger],
      trigger: template.trigger,
      group:
        groups.value.length > 1 ? (template.group ?? undefined) : undefined,
      form: event.form,
      subject: template.subject,
      body: template.body,
      attachments: template.attachments,

      saveFn: async (message: {
        subject: string;
        body: string;
        attachmentIds: string[] | null;
      }) => {
        await mutate(
          'update',
          (eventId) =>
            api.updateMessageTemplate(eventId, template.id, {
              subject: message.subject,
              body: message.body,
              attachmentIds: message.attachmentIds ?? undefined,
            }),
          { feedback: 'result', reload: true },
        );
      },
    },
  });
}

function setPaused(template: MessageTemplate, paused: boolean) {
  void mutate(
    paused ? 'pause' : 'resume',
    (eventId) => api.updateMessageTemplate(eventId, template.id, { paused }),
    { feedback: 'result', reload: true },
  );
}

function deleteTemplate(id: string) {
  quasar
    .dialog({
      component: ConfirmDialog,
      componentProps: {
        title: t('dialog.delete.title'),
        message: t('dialog.delete.message'),
        okLabel: t('action.delete'),
        color: 'error',
      },
    })
    .onOk(() => {
      void mutate(
        'delete',
        (eventId) => api.deleteMessageTemplate(eventId, id),
        { feedback: 'result', reload: true },
      );
    });
}
</script>

<style scoped>
.templates-content {
  max-width: 960px;
}

.template-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.template-row {
  padding: 0.625rem 0.75rem;
}

.group-flag {
  height: 14px;
}

/* On phones the switch spans the width, its segments shared equally. */
@media (max-width: 599px) {
  .group-switch {
    align-self: stretch;
  }

  .group-switch > :deep(.q-btn) {
    flex: 1 1 0;
    min-width: 0;
  }
}
</style>

<i18n lang="yaml" locale="en">
action:
  add: 'Add template'
  edit: 'Edit template'
  delete: 'Delete template'
  menu: 'Actions'
  pause: 'Pause'
  resume: 'Resume'

page:
  title: 'Automated emails'
  description: 'Customize the email sent to participants each time their registration changes.'

request:
  pause:
    success: 'Email paused'
    error: 'Failed to pause email'
  resume:
    success: 'Email resumed'
    error: 'Failed to resume email'
  create:
    success: 'Message template created successfully'
    error: 'Failed to create message template'
  update:
    success: 'Message template updated successfully'
    error: 'Failed to update message template'
  delete:
    success: 'Message template deleted successfully'
    error: 'Failed to delete message template'

template:
  registration_submitted:
    label: 'Registration submitted'
    description: 'Triggered when a user submits a new registration.'
  registration_confirmed:
    label: 'Registration confirmed'
    description: 'Triggered when a registration is accepted.'
  registration_waitlisted:
    label: 'Registration waitlisted'
    description: 'Triggered when a registration is placed on the waitlist because the limit for this group has been reached.'
  registration_waitlist_accepted:
    label: 'Accepted from the waitlist'
    description: 'Triggered when a registration from the waitlist is accepted.'
  registration_updated:
    label: 'Registration updated'
    description: 'Triggered when any details of a registration are updated after submission.'
  registration_canceled:
    label: 'Registration canceled'
    description: 'Triggered when a registration is canceled.'
  payment_received:
    label: 'Payment received'
    description: 'Triggered when a payment for a registration is recorded.'

status:
  notSent: 'No email is sent'
  paused: 'Paused — no email is sent'

dialog:
  delete:
    title: 'Delete template?'
    message: 'This email will no longer be sent.'
</i18n>

<i18n lang="yaml" locale="de">
action:
  add: 'Vorlage hinzufügen'
  edit: 'Vorlage bearbeiten'
  delete: 'Vorlage löschen'
  menu: 'Aktionen'
  pause: 'Pausieren'
  resume: 'Fortsetzen'

page:
  title: 'Automatische E-Mails'
  description: 'Passe die E-Mails an, die Teilnehmende bei jeder Änderung ihrer Anmeldung erhalten.'

request:
  pause:
    success: 'E-Mail pausiert'
    error: 'Fehler beim Pausieren der E-Mail'
  resume:
    success: 'E-Mail wird wieder gesendet'
    error: 'Fehler beim Fortsetzen der E-Mail'
  create:
    success: 'Nachrichtenvorlage wurde erfolgreich erstellt'
    error: 'Fehler beim Erstellen der Nachrichtenvorlage'
  update:
    success: 'Nachrichtenvorlage wurde erfolgreich aktualisiert'
    error: 'Fehler beim Aktualisieren der Nachrichtenvorlage'
  delete:
    success: 'Nachrichtenvorlage wurde erfolgreich gelöscht'
    error: 'Fehler beim Löschen der Nachrichtenvorlage'

template:
  registration_submitted:
    label: 'Anmeldung eingereicht'
    description: 'Wird ausgelöst, wenn ein Benutzer eine neue Anmeldung einreicht.'
  registration_confirmed:
    label: 'Anmeldung bestätigt'
    description: 'Wird ausgelöst, wenn eine Anmeldung bestätigt wird.'
  registration_waitlisted:
    label: 'Anmeldung auf Warteliste'
    description: 'Wird ausgelöst, wenn eine Registrierung auf die Warteliste gesetzt wird, weil das Limit für diese Gruppe erreicht ist.'
  registration_waitlist_accepted:
    label: 'Von der Warteliste aufgenommen'
    description: 'Wird ausgelöst, wenn eine Registrierung von der Warteliste akzeptiert wird.'
  registration_updated:
    label: 'Anmeldung aktualisiert'
    description: 'Wird ausgelöst, wenn nach der Einreichung einer Anmeldung Details aktualisiert werden.'
  registration_canceled:
    label: 'Anmeldung storniert'
    description: 'Wird ausgelöst, wenn eine Anmeldung storniert wird.'
  payment_received:
    label: 'Zahlung eingegangen'
    description: 'Wird ausgelöst, wenn eine Zahlung für eine Anmeldung erfasst wird.'

status:
  notSent: 'Es wird keine E-Mail gesendet'
  paused: 'Pausiert – es wird keine E-Mail gesendet'

dialog:
  delete:
    title: 'Vorlage löschen?'
    message: 'Diese E-Mail wird danach nicht mehr gesendet.'
</i18n>

<i18n lang="yaml" locale="fr">
action:
  add: 'Ajouter un modèle'
  edit: 'Modifier le modèle'
  delete: 'Supprimer le modèle'
  menu: 'Actions'
  pause: 'Mettre en pause'
  resume: 'Reprendre'

page:
  title: 'E-mails automatiques'
  description: "Personnalisez l'e-mail envoyé aux participants à chaque changement de leur inscription."

request:
  pause:
    success: 'E-mail mis en pause'
    error: "Échec de la mise en pause de l'e-mail"
  resume:
    success: 'E-mail réactivé'
    error: "Échec de la reprise de l'e-mail"
  create:
    success: 'Le modèle de message a été créé avec succès'
    error: 'Échec de la création du modèle de message'
  update:
    success: 'Le modèle de message a été mis à jour avec succès'
    error: 'Échec de la mise à jour du modèle de message'
  delete:
    success: 'Le modèle de message a été supprimé avec succès'
    error: 'Échec de la suppression du modèle de message'

template:
  registration_submitted:
    label: 'Inscription soumise'
    description: "Déclenché lorsqu'un utilisateur soumet une nouvelle inscription."
  registration_confirmed:
    label: 'Inscription confirmée'
    description: "Déclenché lorsqu'une inscription est acceptée."
  registration_waitlisted:
    label: "Inscription en liste d'attente"
    description: "Déclenché lorsqu'une inscription est placée sur la liste d'attente parce que la limite pour ce groupe a été atteinte."
  registration_waitlist_accepted:
    label: "Acceptée depuis la liste d'attente"
    description: "Déclenché lorsqu'une inscription provenant de la liste d'attente est acceptée."
  registration_updated:
    label: 'Inscription mise à jour'
    description: "Déclenché lorsque des détails d'une inscription sont mis à jour après sa soumission."
  registration_canceled:
    label: 'Inscription annulée'
    description: "Déclenché lorsque l'inscription est annulée."
  payment_received:
    label: 'Paiement reçu'
    description: "Déclenché lorsqu'un paiement est enregistré pour une inscription."

status:
  notSent: "Aucun e-mail n'est envoyé"
  paused: "En pause — aucun e-mail n'est envoyé"

dialog:
  delete:
    title: 'Supprimer le modèle ?'
    message: 'Cet e-mail ne sera plus envoyé.'
</i18n>

<i18n lang="yaml" locale="pl">
action:
  add: 'Dodaj szablon'
  edit: 'Edytuj szablon'
  delete: 'Usuń szablon'
  menu: 'Akcje'
  pause: 'Wstrzymaj'
  resume: 'Wznów'

page:
  title: 'Automatyczne e-maile'
  description: 'Dostosuj e-maile wysyłane uczestnikom przy każdej zmianie ich rejestracji.'

request:
  pause:
    success: 'E-mail wstrzymany'
    error: 'Błąd podczas wstrzymywania e-maila'
  resume:
    success: 'E-mail wznowiony'
    error: 'Błąd podczas wznawiania e-maila'
  create:
    success: 'Szablon wiadomości został pomyślnie utworzony'
    error: 'Błąd podczas tworzenia szablonu wiadomości'
  update:
    success: 'Szablon wiadomości został pomyślnie zaktualizowany'
    error: 'Błąd podczas aktualizowania szablonu wiadomości'
  delete:
    success: 'Szablon wiadomości został pomyślnie usunięty'
    error: 'Błąd podczas usuwania szablonu wiadomości'

template:
  registration_submitted:
    label: 'Rejestracja przesłana'
    description: 'Wyzwalane, gdy użytkownik przesyła nową rejestrację.'
  registration_confirmed:
    label: 'Rejestracja potwierdzona'
    description: 'Wyzwalane po zaakceptowaniu rejestracji.'
  registration_waitlisted:
    label: 'Rejestracja na liście oczekujących'
    description: 'Wyzwalane, gdy rejestracja zostaje umieszczona na liście oczekujących, ponieważ limit dla tej grupy został osiągnięty.'
  registration_waitlist_accepted:
    label: 'Rejestracja z listy oczekujących zaakceptowana'
    description: 'Wyzwalane, gdy rejestracja z listy oczekujących zostanie zaakceptowana.'
  registration_updated:
    label: 'Rejestracja zaktualizowana'
    description: 'Wyzwalane, gdy szczegóły rejestracji zostają zaktualizowane po jej przesłaniu.'
  registration_canceled:
    label: 'Rejestracja anulowana'
    description: 'Wyzwalane, gdy rejestracja zostaje anulowana.'
  payment_received:
    label: 'Płatność otrzymana'
    description: 'Wyzwalane, gdy zostanie zarejestrowana płatność za rejestrację.'

status:
  notSent: 'Żaden e-mail nie jest wysyłany'
  paused: 'Wstrzymano — żaden e-mail nie jest wysyłany'

dialog:
  delete:
    title: 'Usunąć szablon?'
    message: 'Ten e-mail nie będzie już wysyłany.'
</i18n>

<i18n lang="yaml" locale="cs">
action:
  add: 'Přidat šablonu'
  edit: 'Upravit šablonu'
  delete: 'Smazat šablonu'
  menu: 'Akce'
  pause: 'Pozastavit'
  resume: 'Obnovit'

page:
  title: 'Automatické e-maily'
  description: 'Upravte e-maily zasílané účastníkům při každé změně jejich registrace.'

request:
  pause:
    success: 'E-mail pozastaven'
    error: 'Chyba při pozastavení e-mailu'
  resume:
    success: 'E-mail obnoven'
    error: 'Chyba při obnovení e-mailu'
  create:
    success: 'Šablona zprávy byla úspěšně vytvořena'
    error: 'Chyba při vytváření šablony zprávy'
  update:
    success: 'Šablona zprávy byla úspěšně aktualizována'
    error: 'Chyba při aktualizaci šablony zprávy'
  delete:
    success: 'Šablona zprávy byla úspěšně smazána'
    error: 'Chyba při mazání šablony zprávy'

template:
  registration_submitted:
    label: 'Registrace odeslána'
    description: 'Spouští se, když uživatel odešle novou registraci.'
  registration_confirmed:
    label: 'Registrace potvrzena'
    description: 'Spustí se, když je registrace přijata.'
  registration_waitlisted:
    label: 'Registrace na čekací listině'
    description: 'Spustí se, když je registrace zařazena na čekací listinu, protože byl dosažen limit pro tuto skupinu.'
  registration_waitlist_accepted:
    label: 'Registrace z čekací listiny přijata'
    description: 'Spustí se, když je přijata registrace z čekací listiny.'
  registration_updated:
    label: 'Registrace aktualizována'
    description: 'Spouští se, když jsou po odeslání registrace aktualizovány její údaje.'
  registration_canceled:
    label: 'Registrace zrušena'
    description: 'Spouští se, když je registrace zrušena.'
  payment_received:
    label: 'Platba přijata'
    description: 'Spouští se, když je zaznamenána platba za registraci.'

status:
  notSent: 'Žádný e-mail se neodesílá'
  paused: 'Pozastaveno – žádný e-mail se neodesílá'

dialog:
  delete:
    title: 'Smazat šablonu?'
    message: 'Tento e-mail se již nebude odesílat.'
</i18n>
