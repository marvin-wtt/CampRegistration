<template>
  <page-state-handler
    padding
    :error="eventError"
    class="settings-page row justify-center"
  >
    <div
      class="settings-content col-12 col-md-11 col-lg-10 column no-wrap q-gutter-y-lg"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      >
        <q-skeleton
          v-if="loading"
          type="QChip"
          width="160px"
          class="q-mt-sm"
        />
        <owning-organization-chip
          v-else-if="event"
          class="q-mt-sm"
          subject="event"
          :organization-id="event.organizationId"
          :organization-name="event.organizationName"
          :verification-status="event.organizationVerificationStatus"
        />
      </page-header>

      <div
        v-if="loading"
        class="settings-grid"
      >
        <q-item
          v-for="width in ['45%', '60%', '35%', '55%', '40%', '50%']"
          :key="width"
          class="settings-tile bg-surface-container-low rounded-lg q-py-md"
        >
          <q-item-section avatar>
            <q-skeleton type="QAvatar" />
          </q-item-section>

          <q-item-section>
            <q-skeleton
              type="text"
              width="30%"
            />
            <q-skeleton
              type="text"
              :width="width"
            />
          </q-item-section>
        </q-item>
      </div>

      <template v-else>
        <section
          v-for="group in groups"
          :key="group.name"
        >
          <h2
            class="text-subtitle2 text-weight-medium text-on-surface-variant q-mt-none q-mb-sm"
          >
            {{ t(`groups.${group.name}`) }}
          </h2>

          <div class="settings-grid">
            <q-item
              v-for="item in group.items"
              :key="item.name"
              :to="{ name: item.routeName }"
              v-ripple
              clickable
              class="settings-tile bg-surface-container-low rounded-lg q-py-md"
            >
              <q-item-section avatar>
                <q-avatar
                  :color="`${group.color}-container`"
                  :text-color="`on-${group.color}-container`"
                  :icon="item.icon"
                />
              </q-item-section>

              <q-item-section>
                <q-item-label class="text-weight-medium">
                  {{ item.label }}
                </q-item-label>
                <q-item-label caption>
                  {{ item.description }}
                </q-item-label>
              </q-item-section>
            </q-item>
          </div>
        </section>
      </template>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useEventRouteAccess } from '@/composables/permissions';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { storeToRefs } from 'pinia';
import { useProfileStore } from '@/stores/profile-store';
import OwningOrganizationChip from '@/components/common/OwningOrganizationChip.vue';

const { t } = useI18n();
const { canAccessRoute } = useEventRouteAccess();
const profileStore = useProfileStore();
const { data: event, error: eventError } = storeToRefs(useEventDetailsStore());

// The items depend on permissions (profile and event). The layout starts the
// event fetch after this page's first render, so `isLoading` isn't set yet.
const loading = computed<boolean>(
  () =>
    profileStore.user === undefined ||
    (event.value === undefined && !eventError.value),
);

interface SettingsItem {
  name: string;
  label: string;
  description: string;
  icon: string;
  routeName: string;
}

interface SettingsGroup {
  name: 'setup' | 'content' | 'compliance';
  color: 'primary' | 'secondary' | 'tertiary';
  items: SettingsItem[];
}

function item(name: string, icon: string): SettingsItem {
  return {
    name,
    label: t(`${name}.label`),
    description: t(`${name}.description`),
    icon,
    routeName: `management.event.settings.${name}`,
  };
}

const allGroups = computed<SettingsGroup[]>(() => [
  {
    name: 'setup',
    color: 'primary',
    items: [
      item('edit', 'edit'),
      item('form', 'feed'),
      item('navigation', 'visibility'),
    ],
  },
  {
    name: 'content',
    color: 'secondary',
    items: [item('emails', 'email'), item('files', 'folder')],
  },
  {
    name: 'compliance',
    color: 'tertiary',
    items: [
      item('access', 'key'),
      item('privacy', 'privacy_tip'),
      item('data', 'delete_sweep'),
      item('audit', 'history'),
    ],
  },
]);

const groups = computed<SettingsGroup[]>(() =>
  allGroups.value
    .map((group) => ({
      ...group,
      items: group.items.filter((i) => canAccessRoute(i.routeName)),
    }))
    .filter((group) => group.items.length > 0),
);
</script>

<style scoped>
/* Fills as many ~300px columns as fit: one on phones, up to three on desktop. */
.settings-content {
  max-width: 960px;
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 16px;
}

.settings-tile {
  align-items: flex-start;
}

/* The default page padding feels cramped under the app bar on phones. */
@media (max-width: 599px) {
  .settings-page {
    padding-top: 24px;
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Settings'
subtitle: 'Configure your event.'
groups:
  setup: 'Event setup'
  content: 'Content & communication'
  compliance: 'Access & compliance'
access:
  label: 'Access'
  description: 'Manage who can view and edit this event.'
edit:
  label: 'Edit'
  description: 'Edit the general details of this event.'
form:
  label: 'Registration Form'
  description: 'Design and customize the registration form and theme.'
navigation:
  label: 'Navigation'
  description: "Choose which features appear in this event's navigation and dashboard."
emails:
  label: 'Automated emails'
  description: 'Emails sent automatically to participants when their registration changes.'
files:
  label: 'Files'
  description: 'Upload and manage files for this event.'
data:
  label: 'Data & deletion'
  description: 'Retention periods, and deleting registration data or the event.'
privacy:
  label: 'Privacy'
  description: 'What this event adds to the privacy information of its organisation.'
audit:
  label: 'Audit Log'
  description: 'Review the history of changes made to this event.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Einstellungen'
subtitle: 'Konfiguriere deine Veranstaltung.'
groups:
  setup: 'Einrichtung'
  content: 'Inhalte & Kommunikation'
  compliance: 'Zugriff & Datenschutz'
access:
  label: 'Zugriff'
  description: 'Verwalte, wer diese Veranstaltung ansehen und bearbeiten kann.'
edit:
  label: 'Bearbeiten'
  description: 'Bearbeite die allgemeinen Angaben dieser Veranstaltung.'
form:
  label: 'Anmeldeformular'
  description: 'Gestalte und passe das Anmeldeformular und das Design an.'
navigation:
  label: 'Navigation'
  description: 'Wähle aus, welche Funktionen in der Navigation und im Dashboard dieser Veranstaltung angezeigt werden.'
emails:
  label: 'Automatische E-Mails'
  description: 'E-Mails, die Teilnehmenden bei Änderungen ihrer Anmeldung automatisch gesendet werden.'
files:
  label: 'Dateien'
  description: 'Lade Dateien für diese Veranstaltung hoch und verwalte sie.'
data:
  label: 'Daten & Löschung'
  description: 'Speicherfristen sowie das Löschen von Anmeldedaten oder der Veranstaltung.'
privacy:
  label: 'Datenschutz'
  description: 'Was diese Freizeit den Datenschutzinformationen ihrer Organisation hinzufügt.'
audit:
  label: 'Aktivitätsprotokoll'
  description: 'Sieh dir den Änderungsverlauf dieser Veranstaltung an.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Paramètres'
subtitle: 'Configurez votre événement.'
groups:
  setup: 'Configuration'
  content: 'Contenu et communication'
  compliance: 'Accès et conformité'
access:
  label: 'Accès'
  description: 'Gérez qui peut consulter et modifier cet événement.'
edit:
  label: 'Modifier'
  description: 'Modifiez les informations générales de cet événement.'
form:
  label: "Formulaire d'inscription"
  description: "Concevez et personnalisez le formulaire d'inscription et le thème."
navigation:
  label: 'Navigation'
  description: 'Choisissez les fonctionnalités affichées dans la navigation et le tableau de bord de cet événement.'
emails:
  label: 'E-mails automatiques'
  description: 'E-mails envoyés automatiquement aux participants lorsque leur inscription change.'
files:
  label: 'Fichiers'
  description: 'Téléchargez et gérez les fichiers de cet événement.'
data:
  label: 'Données et suppression'
  description: 'Durées de conservation et suppression des données d’inscription ou de l’événement.'
privacy:
  label: 'Confidentialité'
  description: 'Ce que ce séjour ajoute aux informations de son organisation.'
audit:
  label: 'Journal d’activité'
  description: 'Consultez l’historique des modifications apportées à cet événement.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Ustawienia'
subtitle: 'Skonfiguruj swoje wydarzenie.'
groups:
  setup: 'Konfiguracja'
  content: 'Treści i komunikacja'
  compliance: 'Dostęp i zgodność'
access:
  label: 'Dostęp'
  description: 'Zarządzaj tym, kto może przeglądać i edytować ten wydarzenie.'
edit:
  label: 'Edytuj'
  description: 'Edytuj ogólne dane tego wydarzenia.'
form:
  label: 'Formularz rejestracyjny'
  description: 'Zaprojektuj i dostosuj formularz rejestracyjny i motyw.'
navigation:
  label: 'Nawigacja'
  description: 'Wybierz funkcje widoczne w nawigacji i na pulpicie tego wydarzenia.'
emails:
  label: 'Automatyczne e-maile'
  description: 'E-maile wysyłane automatycznie uczestnikom przy zmianie ich rejestracji.'
files:
  label: 'Pliki'
  description: 'Przesyłaj pliki dla tego wydarzenia i zarządzaj nimi.'
data:
  label: 'Dane i usuwanie'
  description: 'Okresy przechowywania oraz usuwanie danych zgłoszeń lub wydarzenia.'
privacy:
  label: 'Prywatność'
  description: 'Co ten wydarzenie dodaje do informacji swojej organizacji.'
audit:
  label: 'Dziennik aktywności'
  description: 'Przejrzyj historię zmian wprowadzonych w tym wydarzeniu.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Nastavení'
subtitle: 'Nakonfigurujte svou akci.'
groups:
  setup: 'Nastavení akce'
  content: 'Obsah a komunikace'
  compliance: 'Přístup a soulad'
access:
  label: 'Přístup'
  description: 'Spravujte, kdo může tuto akci zobrazit a upravovat.'
edit:
  label: 'Upravit'
  description: 'Upravte obecné údaje této akce.'
form:
  label: 'Registrační formulář'
  description: 'Navrhněte a přizpůsobte registrační formulář a vzhled.'
navigation:
  label: 'Navigace'
  description: 'Vyberte, které funkce se zobrazí v navigaci a na přehledu této akce.'
emails:
  label: 'Automatické e-maily'
  description: 'E-maily automaticky odesílané účastníkům při změně jejich registrace.'
files:
  label: 'Soubory'
  description: 'Nahrávejte a spravujte soubory pro tuto akci.'
data:
  label: 'Údaje a mazání'
  description: 'Lhůty uchování a mazání údajů z přihlášek nebo akce.'
privacy:
  label: 'Soukromí'
  description: 'Co tato akce doplňuje k informacím své organizace.'
audit:
  label: 'Deník aktivit'
  description: 'Prohlédněte si historii změn této akce.'
</i18n>
