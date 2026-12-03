<template>
  <page-state-handler
    padding
    :error
    :loading="isLoading"
    class="row justify-center"
  >
    <div
      class="list-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('scope')"
      >
        <template #actions>
          <m-btn
            v-if="canCreateEvent"
            :label="quasar.screen.gt.xs ? t('action.create') : undefined"
            :aria-label="t('action.create')"
            :round="quasar.screen.xs"
            icon="add"
            primary
            no-caps
            data-test="organization-events-create"
            @click="onCreateEvent"
          />
        </template>
      </page-header>

      <q-card
        v-if="events.length > 0"
        flat
        class="bg-surface-container-low rounded-xl q-pa-sm"
      >
        <q-list class="item-list">
          <q-item
            v-for="event in events"
            :key="event.id"
            clickable
            :to="{
              name: 'management.event.settings',
              params: { eventId: event.id },
            }"
            class="item-row rounded-lg"
          >
            <q-item-section avatar>
              <q-avatar
                size="40px"
                font-size="20px"
                color="secondary-container"
                text-color="on-secondary-container"
                icon="cabin"
              />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-weight-medium">
                {{ to(event.name) }}
              </q-item-label>
              <q-item-label caption>
                {{ d(new Date(event.startAt), 'short') }} –
                {{ d(new Date(event.endAt), 'short') }}
              </q-item-label>
            </q-item-section>

            <q-item-section side>
              <div class="row items-center q-gutter-xs">
                <q-chip
                  v-if="!event.listed"
                  dense
                  square
                  icon="lock"
                  color="surface-container-highest"
                  text-color="on-surface-variant"
                  :label="t('listed')"
                />
                <q-chip
                  dense
                  square
                  :color="STATUS_COLORS[event.registrationStatus].color"
                  :text-color="
                    STATUS_COLORS[event.registrationStatus].textColor
                  "
                  :label="t(`status.${event.registrationStatus}`)"
                />
              </div>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>

      <q-card
        v-else-if="!isLoading"
        flat
        class="bg-surface-container-low rounded-xl"
      >
        <q-card-section class="column items-center text-center q-pa-xl">
          <q-avatar
            size="56px"
            color="secondary-container"
            text-color="on-secondary-container"
            icon="cabin"
          />
          <div class="text-subtitle1 text-weight-medium q-mt-md">
            {{ t('empty') }}
          </div>
          <m-btn
            v-if="canCreateEvent"
            :label="t('action.create')"
            icon="add"
            primary
            no-caps
            class="q-mt-md"
            data-test="organization-events-create-empty"
            @click="onCreateEvent"
          />
        </q-card-section>
      </q-card>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { useOrganizationEventsStore } from '@/stores/organization-events-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { useOrganizationPermissions } from '@/composables/organizationPermissions';
import { useCreateEventFlow } from '@/composables/createEventFlow';
import type {
  Event,
  EventRegistrationStatus,
} from '@camp-registration/common/entities';

const { t, d } = useI18n();
const { to } = useObjectTranslation();
const store = useOrganizationEventsStore();
const { data, isLoading, error } = storeToRefs(store);
const quasar = useQuasar();
const route = useRoute();
const { eventCreationOrganizationIds } = useOrganizationPermissions();
const { createEvent } = useCreateEventFlow();

// Matches the create flow's gate, which reads memberships only.
const canCreateEvent = computed(() =>
  eventCreationOrganizationIds.value.includes(
    route.params.organizationId as string,
  ),
);

function onCreateEvent() {
  void createEvent(route.params.organizationId as string);
}

const events = computed<Event[]>(() => data.value ?? []);

const STATUS_COLORS: Record<
  EventRegistrationStatus,
  { color: string; textColor: string }
> = {
  open: { color: 'positive-container', textColor: 'on-positive-container' },
  upcoming: { color: 'info-container', textColor: 'on-info-container' },
  closed: {
    color: 'surface-container-highest',
    textColor: 'on-surface-variant',
  },
};

void store.fetchData();
</script>

<style scoped>
.list-shell {
  max-width: 960px;
}

.item-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-row {
  padding: 0.625rem 0.75rem;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Events'
scope: 'You can see every event of this organization and close its registration. Viewing participants requires a separate invitation to the event.'
listed: 'Unlisted'
empty: 'This organization has no events yet'
action:
  create: 'Create event'
status:
  open: 'Registration open'
  upcoming: 'Registration upcoming'
  closed: 'Registration closed'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Veranstaltungen'
scope: 'Du siehst jede Veranstaltung dieser Organisation und kannst dessen Anmeldung schließen. Für die Teilnehmenden ist eine separate Einladung zur Veranstaltung nötig.'
listed: 'Nicht gelistet'
empty: 'Diese Organisation hat noch keine Veranstaltungen'
action:
  create: 'Veranstaltung erstellen'
status:
  open: 'Anmeldung offen'
  upcoming: 'Anmeldung bevorstehend'
  closed: 'Anmeldung geschlossen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Événements'
scope: 'Tu vois chaque événement de cette organisation et peux en fermer les inscriptions. Voir les participants nécessite une invitation distincte au événement.'
listed: 'Non répertorié'
empty: "Cette organisation n'a pas encore d'événements"
action:
  create: 'Créer un événement'
status:
  open: 'Inscriptions ouvertes'
  upcoming: 'Inscriptions à venir'
  closed: 'Inscriptions fermées'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Wydarzenia'
scope: 'Widzisz każde wydarzenie tej organizacji i możesz zamknąć jego rejestrację. Podgląd uczestników wymaga osobnego zaproszenia do wydarzenia.'
listed: 'Ukryty'
empty: 'Ta organizacja nie ma jeszcze wydarzeń'
action:
  create: 'Utwórz wydarzenie'
status:
  open: 'Rejestracja otwarta'
  upcoming: 'Rejestracja wkrótce'
  closed: 'Rejestracja zamknięta'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Akce'
scope: 'Vidíš každou akci této organizace a můžeš uzavřít její registraci. Zobrazení účastníků vyžaduje samostatné pozvání do akce.'
listed: 'Skrytý'
empty: 'Tato organizace zatím nemá žádné akce'
action:
  create: 'Vytvořit akci'
status:
  open: 'Registrace otevřena'
  upcoming: 'Registrace se blíží'
  closed: 'Registrace uzavřena'
</i18n>
