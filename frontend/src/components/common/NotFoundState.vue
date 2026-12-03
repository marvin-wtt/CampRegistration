<template>
  <q-page
    class="column flex-center q-pa-lg text-center"
    data-test="not-found-state"
  >
    <q-icon
      name="o_search_off"
      size="64px"
      color="on-surface-variant"
    />
    <div class="text-h6 q-mt-md">{{ t(`title.${scope}`) }}</div>
    <div
      class="text-body2 text-on-surface-variant q-mt-sm"
      style="max-width: 420px"
    >
      {{ t(`message.${scope}`) }}
    </div>
    <m-btn
      :label="t(`back.${scope}`)"
      :to="{ name: INDEX_ROUTES[scope] }"
      icon="arrow_back"
      tonal
      primary
      class="q-mt-lg"
      no-caps
    />
  </q-page>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { PermissionScope } from '@camp-registration/common/permissions';

const { scope } = defineProps<{
  scope: PermissionScope;
}>();

const { t } = useI18n();

const INDEX_ROUTES: Record<PermissionScope, string> = {
  event: 'management.events',
  newsletter: 'management.newsletters',
  organization: 'management.organizations',
};
</script>

<i18n lang="yaml" locale="en">
title:
  event: "This event doesn't exist"
  newsletter: "This newsletter doesn't exist"
  organization: "This organization doesn't exist"
message:
  event: 'The link may be wrong, or the event has been deleted.'
  newsletter: 'The link may be wrong, or the newsletter has been deleted.'
  organization: 'The link may be wrong, or the organization has been deleted.'
back:
  event: 'All events'
  newsletter: 'All newsletters'
  organization: 'All organizations'
</i18n>

<i18n lang="yaml" locale="de">
title:
  event: 'Diese Veranstaltung gibt es nicht'
  newsletter: 'Diesen Newsletter gibt es nicht'
  organization: 'Diese Organisation gibt es nicht'
message:
  event: 'Vielleicht ist der Link falsch, oder die Veranstaltung wurde gelöscht.'
  newsletter: 'Vielleicht ist der Link falsch, oder der Newsletter wurde gelöscht.'
  organization: 'Vielleicht ist der Link falsch, oder die Organisation wurde gelöscht.'
back:
  event: 'Alle Veranstaltungen'
  newsletter: 'Alle Newsletter'
  organization: 'Alle Organisationen'
</i18n>

<i18n lang="yaml" locale="fr">
title:
  event: "Cet événement n'existe pas"
  newsletter: "Cette newsletter n'existe pas"
  organization: "Cette organisation n'existe pas"
message:
  event: "Le lien est peut-être erroné, ou l'événement a été supprimé."
  newsletter: 'Le lien est peut-être erroné, ou la newsletter a été supprimée.'
  organization: "Le lien est peut-être erroné, ou l'organisation a été supprimée."
back:
  event: 'Tous les événements'
  newsletter: 'Toutes les newsletters'
  organization: 'Toutes les organisations'
</i18n>

<i18n lang="yaml" locale="pl">
title:
  event: 'To wydarzenie nie istnieje'
  newsletter: 'Ten newsletter nie istnieje'
  organization: 'Ta organizacja nie istnieje'
message:
  event: 'Link może być błędny albo wydarzenie zostało usunięte.'
  newsletter: 'Link może być błędny albo newsletter został usunięty.'
  organization: 'Link może być błędny albo organizacja została usunięta.'
back:
  event: 'Wszystkie wydarzenia'
  newsletter: 'Wszystkie newslettery'
  organization: 'Wszystkie organizacje'
</i18n>

<i18n lang="yaml" locale="cs">
title:
  event: 'Tato akce neexistuje'
  newsletter: 'Tento newsletter neexistuje'
  organization: 'Tato organizace neexistuje'
message:
  event: 'Odkaz je možná chybný, nebo byla akce smazána.'
  newsletter: 'Odkaz je možná chybný, nebo byl newsletter smazán.'
  organization: 'Odkaz je možná chybný, nebo byla organizace smazána.'
back:
  event: 'Všechny akce'
  newsletter: 'Všechny newslettery'
  organization: 'Všechny organizace'
</i18n>
