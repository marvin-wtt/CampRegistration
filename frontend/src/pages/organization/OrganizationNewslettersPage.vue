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
      />

      <q-card
        v-if="newsletters.length > 0"
        flat
        class="bg-surface-container-low rounded-xl q-pa-sm"
      >
        <q-list class="item-list">
          <q-item
            v-for="newsletter in newsletters"
            :key="newsletter.id"
            clickable
            :to="{
              name: 'management.newsletter',
              params: { newsletterId: newsletter.id },
            }"
            class="item-row rounded-lg"
          >
            <q-item-section avatar>
              <q-avatar
                size="40px"
                font-size="20px"
                color="secondary-container"
                text-color="on-secondary-container"
                icon="mail"
              />
            </q-item-section>

            <q-item-section>
              <q-item-label class="text-weight-medium">
                {{ newsletter.name }}
              </q-item-label>
              <q-item-label
                v-if="newsletter.description"
                caption
                lines="1"
              >
                {{ newsletter.description }}
              </q-item-label>
            </q-item-section>

            <q-item-section
              v-if="newsletter.organizationVerificationStatus !== 'VERIFIED'"
              side
            >
              <q-chip
                dense
                square
                icon="block"
                color="error-container"
                text-color="on-error-container"
                :label="t('sendingBlocked')"
              />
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
            icon="mail"
          />
          <div class="text-subtitle1 text-weight-medium q-mt-md">
            {{ t('empty') }}
          </div>
        </q-card-section>
      </q-card>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { storeToRefs } from 'pinia';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import { useOrganizationNewslettersStore } from '@/stores/organization-newsletters-store';
import type { Newsletter } from '@camp-registration/common/entities';

const { t } = useI18n();
const store = useOrganizationNewslettersStore();
const { data, isLoading, error } = storeToRefs(store);

const newsletters = computed<Newsletter[]>(() => data.value ?? []);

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
title: 'Newsletters'
scope: 'You can see every newsletter of this organization and who runs it. Reading subscribers or sending requires a separate invitation.'
sendingBlocked: 'Cannot send'
empty: 'This organization has no newsletters yet'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Newsletter'
scope: 'Du siehst jeden Newsletter dieser Organisation und wer ihn betreut. Für Abonnenten und den Versand ist eine separate Einladung nötig.'
sendingBlocked: 'Kein Versand'
empty: 'Diese Organisation hat noch keine Newsletter'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Newsletters'
scope: 'Tu vois chaque newsletter de cette organisation et qui la gère. Consulter les abonnés ou envoyer nécessite une invitation distincte.'
sendingBlocked: 'Envoi impossible'
empty: "Cette organisation n'a pas encore de newsletters"
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Newslettery'
scope: 'Widzisz każdy newsletter tej organizacji i osoby nim zarządzające. Podgląd subskrybentów i wysyłka wymagają osobnego zaproszenia.'
sendingBlocked: 'Brak wysyłki'
empty: 'Ta organizacja nie ma jeszcze newsletterów'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Newslettery'
scope: 'Vidíš každý newsletter této organizace a kdo jej spravuje. Zobrazení odběratelů a odesílání vyžaduje samostatné pozvání.'
sendingBlocked: 'Nelze odeslat'
empty: 'Tato organizace zatím nemá žádné newslettery'
</i18n>
