<template>
  <page-state-handler
    padding
    :error="eventError ?? error"
    class="navigation-settings-page row justify-center"
  >
    <div
      class="navigation-content col-12 col-md-11 col-lg-10 column no-wrap q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      />

      <q-banner
        v-if="readOnly"
        dense
        class="bg-surface-container-high text-on-surface-variant rounded-lg"
      >
        <template #avatar>
          <q-icon name="lock" />
        </template>
        {{ t('readOnly') }}
      </q-banner>

      <q-card
        flat
        class="bg-surface-container-low rounded-xl q-pa-sm"
      >
        <q-list class="toggle-list">
          <q-item
            v-for="item in hideableItems"
            :key="item.name"
            tag="label"
            class="toggle-row rounded-lg"
          >
            <q-item-section avatar>
              <q-avatar
                size="40px"
                font-size="20px"
                color="secondary-container"
                text-color="on-secondary-container"
                :icon="item.icon"
              />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-weight-medium">
                {{ t(`${item.name}.label`) }}
              </q-item-label>
              <q-item-label caption>
                {{ t(`${item.name}.description`) }}
              </q-item-label>
            </q-item-section>

            <q-item-section side>
              <q-toggle
                :model-value="isVisible(item.name)"
                :disable="isLoading || readOnly"
                @update:model-value="(value) => setVisible(item.name, value)"
              />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card
        flat
        class="bg-surface-container-low rounded-xl q-pa-sm"
      >
        <q-item
          tag="label"
          class="toggle-row rounded-lg"
        >
          <q-item-section avatar>
            <q-avatar
              size="40px"
              font-size="20px"
              color="secondary-container"
              text-color="on-secondary-container"
              icon="checklist"
            />
          </q-item-section>

          <q-item-section>
            <q-item-label class="text-weight-medium">
              {{ t('onboarding.label') }}
            </q-item-label>
            <q-item-label caption>
              {{ t('onboarding.description') }}
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-toggle
              v-model="onboardingShown"
              :disable="onboardingLoading || readOnly"
              data-test="navigation-onboarding-toggle"
            />
          </q-item-section>
        </q-item>
      </q-card>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import { useI18n } from 'vue-i18n';
import { EVENT_NAVIGATION_ITEMS } from '@/config/eventNavigationItems';
import { useNavigationSettings } from '@/composables/eventNavigationSettings';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { usePermissions } from '@/composables/permissions';
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useProfileStore } from '@/stores/profile-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useEventSettings } from '@/composables/eventSettings';
import { DEFAULT_ONBOARDING_SETTINGS } from '@/composables/onboardingChecklist';
import {
  SETTING_KEYS,
  type OnboardingSettings,
} from '@camp-registration/common/settings';

const { t } = useI18n();
const { can } = usePermissions();
const profileStore = useProfileStore();
const { data: event, error: eventError } = storeToRefs(useEventDetailsStore());

const { settings, isLoading, error } = useNavigationSettings();

// The dashboard's checklist, brought back here once it was hidden.
const { settings: onboarding, isLoading: onboardingLoading } =
  useEventSettings<OnboardingSettings>(SETTING_KEYS.ONBOARDING, {
    ...DEFAULT_ONBOARDING_SETTINGS,
  });

const onboardingShown = computed<boolean>({
  get: () => !onboarding.hidden,
  set: (shown) => {
    onboarding.hidden = !shown;
  },
});

// Permissions resolve only once both profile and event are loaded.
const readOnly = computed<boolean>(
  () =>
    profileStore.user !== undefined &&
    event.value !== undefined &&
    !can('event.edit'),
);

const hideableItems = EVENT_NAVIGATION_ITEMS.filter((item) => item.hideable);

function isVisible(name: string): boolean {
  return !settings.hiddenItems.includes(name);
}

function setVisible(name: string, visible: boolean) {
  settings.hiddenItems = visible
    ? settings.hiddenItems.filter((item) => item !== name)
    : [...settings.hiddenItems, name];
}
</script>

<style scoped>
.navigation-content {
  max-width: 960px;
}

.toggle-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.toggle-row {
  padding: 0.625rem 0.75rem;
}

@media (max-width: 599px) {
  .navigation-settings-page {
    padding-top: 24px;
  }
}
</style>

<i18n lang="yaml" locale="en">
title: 'Navigation'
subtitle: "Choose which features appear in this event's navigation and dashboard."
readOnly: 'You can view these settings but not change them.'
contact:
  label: 'Contact'
  description: 'Show or hide the contact page.'
program_planner:
  label: 'Program'
  description: 'Show or hide the program planner.'
room_planner:
  label: 'Room Planner'
  description: 'Show or hide the room planner.'
tasks:
  label: 'Tasks'
  description: 'Show or hide the task list.'
chore_planner:
  label: 'Duty Roster'
  description: 'Show or hide the duty roster.'
finances:
  label: 'Finances'
  description: 'Show or hide expenses, payouts and balances.'
onboarding:
  label: 'Show onboarding checklist'
  description: 'Show the setup steps on the dashboard until the event starts.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Navigation'
subtitle: 'Wähle aus, welche Funktionen in der Navigation und im Dashboard dieser Veranstaltung angezeigt werden.'
readOnly: 'Du kannst diese Einstellungen ansehen, aber nicht ändern.'
contact:
  label: 'Kontakt'
  description: 'Kontaktseite ein- oder ausblenden.'
program_planner:
  label: 'Programm'
  description: 'Programmplaner ein- oder ausblenden.'
room_planner:
  label: 'Raumplaner'
  description: 'Raumplaner ein- oder ausblenden.'
tasks:
  label: 'Aufgaben'
  description: 'Aufgabenliste ein- oder ausblenden.'
chore_planner:
  label: 'Dienstplan'
  description: 'Dienstplan ein- oder ausblenden.'
finances:
  label: 'Finanzen'
  description: 'Ausgaben, Auszahlungen und Salden anzeigen oder ausblenden.'
onboarding:
  label: 'Einrichtungs-Checkliste anzeigen'
  description: 'Zeige die Einrichtungsschritte im Dashboard, bis die Veranstaltung beginnt.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Navigation'
subtitle: 'Choisissez les fonctionnalités affichées dans la navigation et le tableau de bord de cet événement.'
readOnly: 'Vous pouvez consulter ces paramètres, mais pas les modifier.'
contact:
  label: 'Contact'
  description: 'Afficher ou masquer la page de contact.'
program_planner:
  label: 'Programme'
  description: "Afficher ou masquer l'aménageur de programme."
room_planner:
  label: 'Aménageur'
  description: "Afficher ou masquer l'aménageur de chambres."
tasks:
  label: 'Tâches'
  description: 'Afficher ou masquer la liste des tâches.'
chore_planner:
  label: 'Plan des corvées'
  description: 'Afficher ou masquer le plan des corvées.'
finances:
  label: 'Finances'
  description: 'Afficher ou masquer les dépenses, versements et soldes.'
onboarding:
  label: 'Afficher la liste de démarrage'
  description: "Afficher les étapes de configuration sur le tableau de bord jusqu'au début de l'événement."
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Nawigacja'
subtitle: 'Wybierz funkcje widoczne w nawigacji i na pulpicie tego wydarzenia.'
readOnly: 'Możesz przeglądać te ustawienia, ale nie możesz ich zmieniać.'
contact:
  label: 'Kontakt'
  description: 'Pokaż lub ukryj stronę kontaktową.'
program_planner:
  label: 'Program'
  description: 'Pokaż lub ukryj planer programu.'
room_planner:
  label: 'Plan pokoi'
  description: 'Pokaż lub ukryj plan pokoi.'
tasks:
  label: 'Zadania'
  description: 'Pokaż lub ukryj listę zadań.'
chore_planner:
  label: 'Grafik dyżurów'
  description: 'Pokaż lub ukryj grafik dyżurów.'
finances:
  label: 'Finanse'
  description: 'Pokaż lub ukryj wydatki, wypłaty i salda.'
onboarding:
  label: 'Pokaż listę kontrolną konfiguracji'
  description: 'Pokazuj kroki konfiguracji na pulpicie do rozpoczęcia wydarzenia.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Navigace'
subtitle: 'Vyberte, které funkce se zobrazí v navigaci a na přehledu této akce.'
readOnly: 'Tato nastavení můžete zobrazit, ale ne měnit.'
contact:
  label: 'Kontakt'
  description: 'Zobrazit nebo skrýt kontaktní stránku.'
program_planner:
  label: 'Program'
  description: 'Zobrazit nebo skrýt plánovač programu.'
room_planner:
  label: 'Plán pokojů'
  description: 'Zobrazit nebo skrýt plán pokojů.'
tasks:
  label: 'Úkoly'
  description: 'Zobrazit nebo skrýt seznam úkolů.'
chore_planner:
  label: 'Rozpis služeb'
  description: 'Zobrazit nebo skrýt rozpis služeb.'
finances:
  label: 'Finance'
  description: 'Zobrazit nebo skrýt výdaje, výplaty a zůstatky.'
onboarding:
  label: 'Zobrazit kontrolní seznam nastavení'
  description: 'Zobrazovat kroky nastavení na přehledu až do začátku akce.'
</i18n>
