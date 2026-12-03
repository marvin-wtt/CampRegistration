<template>
  <!-- A full-height sheet on phones, never dismissed by a stray tap: the
       body is long and the keyboard takes half the screen. -->
  <responsive-dialog
    ref="dialogRef"
    :snap-points="['full']"
    persistent
    @hide="onDialogHide"
  >
    <dialog-card
      :title="name"
      :subtitle="description"
      :icon
      :width="720"
      @submit="onSave"
      @cancel="onDialogCancel"
    >
      <template
        v-if="group"
        #header-actions
      >
        <q-chip
          dense
          square
          color="surface-container-highest"
          text-color="on-surface"
          class="group-chip q-ma-none q-mt-xs"
        >
          <country-icon
            :country="group"
            class="group-flag q-mr-xs"
          />
          {{ countryName(group, locale) }}
        </q-chip>
      </template>

      <div class="column q-gutter-y-md no-wrap">
        <registration-email-editor
          v-model="message.subject"
          :label="t('field.subject.label')"
          :placeholder="t('field.subject.placeholder')"
          :rules="[
            (val?: string) => !!val?.trim() || t('field.subject.rule.required'),
          ]"
          hide-bottom-space
          :dense="false"
          :form
          single-line
          plain-text
          outlined
          rounded
        />

        <registration-email-editor
          v-model="message.body"
          :label="t('field.body.label')"
          :placeholder="t('field.body.placeholder')"
          :trigger
          :rules="[
            (val?: string) => !!val || t('field.body.rule.required'),
            (val: string) =>
              val.trim() !== '<p></p>' || t('field.body.rule.required'),
          ]"
          hide-bottom-space
          :dense="false"
          :form
          outlined
          rounded
          :style="{ minHeight: '100px' }"
        />

        <file-input
          v-model="files"
          :label="t('field.attachment.label')"
          outlined
          rounded
          dense
        >
          <template #prepend>
            <q-icon name="attach_file" />
          </template>
        </file-input>
      </div>

      <template #actions>
        <q-btn
          :label="t('action.cancel')"
          type="reset"
          color="primary"
          outline
          rounded
        />
        <q-btn
          :label="t('action.save')"
          :loading="saving"
          type="submit"
          color="primary"
          rounded
        />
      </template>
    </dialog-card>
  </responsive-dialog>
</template>

<script setup lang="ts">
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { countryName } from '@/utils/countries';
import { reactive, ref } from 'vue';
import DialogCard from '@/components/common/dialogs/DialogCard.vue';
import ResponsiveDialog from '@/components/common/dialogs/ResponsiveDialog.vue';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import RegistrationEmailEditor from '@/components/event/contact/RegistrationEmailEditor.vue';
import type {
  EventDetails,
  ServiceFile,
} from '@camp-registration/common/entities';
import { deepToRaw } from '@/utils/deepToRaw';
import FileInput, {
  type FileInputModel,
} from '@/components/common/inputs/FileInput.vue';

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } =
  useDialogPluginComponent();
const { t, locale } = useI18n();

defineEmits([...useDialogPluginComponent.emits]);

const {
  name,
  description,
  icon,
  trigger,
  subject,
  body,
  form,
  group,
  attachments,
  saveFn,
} = defineProps<{
  name: string;
  /** When the email is sent. */
  description?: string;
  icon?: string;
  trigger: string;
  subject: string;
  body: string;
  attachments: ServiceFile[] | null;
  form: EventDetails['form'];
  /** Shown only where the event has several groups. */
  group?: string | undefined;

  saveFn: (data: {
    subject: string;
    body: string;
    attachmentIds: string[] | null;
  }) => Promise<void>;
}>();

const files = ref<FileInputModel[]>([...(attachments ?? [])]);

const message = reactive({
  subject: structuredClone(deepToRaw(subject)),
  body: structuredClone(deepToRaw(body)),
});

const saving = ref(false);

async function onSave() {
  saving.value = true;
  try {
    await saveFn({
      ...message,
      attachmentIds: files.value
        .filter((f) => f.id !== undefined)
        .map((f) => f.id),
    });
  } finally {
    saving.value = false;
  }

  onDialogOK();
}
</script>

<style scoped>
.group-flag {
  height: 12px;
}
</style>

<i18n lang="yaml" locale="en">
action:
  save: 'Save'
  cancel: 'Cancel'

field:
  subject:
    label: 'Subject'
    placeholder: 'Type your subject here...'
    rule:
      required: 'The subject is required'
  body:
    label: 'Message'
    placeholder: 'Type your messages here...'
    rule:
      required: 'The message is required'
  attachment:
    label: 'Attachments'
</i18n>

<i18n lang="yaml" locale="de">
action:
  save: 'Speichern'
  cancel: 'Abbrechen'

field:
  subject:
    label: 'Betreff'
    placeholder: 'Gib hier deinen Betreff ein...'
    rule:
      required: 'Der Betreff ist erforderlich'
  body:
    label: 'Nachricht'
    placeholder: 'Gib hier deine Nachricht ein...'
    rule:
      required: 'Die Nachricht ist erforderlich'
  attachment:
    label: 'Anhänge'
</i18n>

<i18n lang="yaml" locale="fr">
action:
  save: 'Enregistrer'
  cancel: 'Annuler'

field:
  subject:
    label: 'Objet'
    placeholder: 'Tapez votre objet ici...'
    rule:
      required: "L'objet est requis"
  body:
    label: 'Message'
    placeholder: 'Tapez votre message ici...'
    rule:
      required: 'Le message est requis'
  attachment:
    label: 'Pièces jointes'
</i18n>

<i18n lang="yaml" locale="pl">
action:
  save: 'Zapisz'
  cancel: 'Anuluj'

field:
  subject:
    label: 'Temat'
    placeholder: 'Wpisz tutaj temat...'
    rule:
      required: 'Temat jest wymagany'
  body:
    label: 'Wiadomość'
    placeholder: 'Wpisz tutaj swoją wiadomość...'
    rule:
      required: 'Wiadomość jest wymagana'
  attachment:
    label: 'Załączniki'
</i18n>

<i18n lang="yaml" locale="cs">
action:
  save: 'Uložit'
  cancel: 'Zrušit'

field:
  subject:
    label: 'Předmět'
    placeholder: 'Zadejte zde předmět...'
    rule:
      required: 'Předmět je povinný'
  body:
    label: 'Zpráva'
    placeholder: 'Zadejte zde svou zprávu...'
    rule:
      required: 'Zpráva je povinná'
  attachment:
    label: 'Přílohy'
</i18n>
