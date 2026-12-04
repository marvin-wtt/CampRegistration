<template>
  <responsive-dialog
    ref="dialogRef"
    :snap-points="[0.6, 'full']"
    @hide="onDialogHide"
  >
    <q-card
      class="details-card column no-wrap"
      :class="sheet ? 'details-card--sheet' : 'rounded-xl'"
      :flat="sheet"
    >
      <m-toolbar class="details-toolbar q-px-sm">
        <q-icon
          name="mail"
          size="sm"
          class="q-mx-sm"
        />
        <q-toolbar-title class="text-subtitle1 text-weight-medium">
          {{ t('title') }}
        </q-toolbar-title>
        <m-btn
          v-close-popup
          class="header-btn"
          dense
          text
          round
          icon="close"
          @click="onDialogCancel"
        >
          <q-tooltip>{{ t('action.close') }}</q-tooltip>
        </m-btn>
      </m-toolbar>

      <!-- Sized to the email, scrolling only once it outgrows the viewport. -->
      <message-view
        :message
        :registrations
        :can-delete
        :can-reuse
        class="details-view"
        @action="onDialogOK"
      />
    </q-card>
  </responsive-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { MToolbar } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eToolbar';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import type { Message, Registration } from '@inscriva/common/entities';
import MessageView from '@/components/event/contact/MessageView.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';

defineEmits([...useDialogPluginComponent.emits]);

const { t } = useI18n();
const quasar = useQuasar();
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();

// A static snapshot rather than a reactive store lookup (unlike
// RegistrationDetailsDialog): messages have no in-place editors elsewhere in
// the UI, so there's nothing for this dialog to stay in sync with.
const { canDelete = false, canReuse = false } = defineProps<{
  message: Message;
  registrations: Registration[];
  canDelete?: boolean;
  canReuse?: boolean;
}>();

// Mirrors ResponsiveDialog's switch to a bottom sheet.
const sheet = computed<boolean>(() => quasar.screen.lt.sm);
</script>

<style scoped>
.details-card {
  width: min(720px, 95vw);
  max-width: min(900px, 95vw);
  max-height: 88vh;
  background: var(--md3-surface-container-low);
  overflow: hidden;
}

/* The sheet draws the surface and sets the height. */
.details-card--sheet {
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  background: transparent;
}

.details-toolbar {
  background: transparent;
}

.details-view {
  flex: 1 1 auto;
}

.header-btn {
  color: var(--md3-on-surface-variant);
}
</style>

<i18n lang="yaml" locale="en">
title: 'Sent message'
action:
  close: 'Close'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Gesendete Nachricht'
action:
  close: 'Schließen'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Message envoyé'
action:
  close: 'Fermer'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Wysłana wiadomość'
action:
  close: 'Zamknij'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Odeslaná zpráva'
action:
  close: 'Zavřít'
</i18n>
