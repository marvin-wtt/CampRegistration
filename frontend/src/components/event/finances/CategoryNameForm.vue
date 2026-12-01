<template>
  <!-- A category or group name, typed in place: new, or a rename. Checked
       on save only, so an untouched field shows no error. -->
  <q-form
    class="row items-start no-wrap q-gutter-x-xs"
    @submit.prevent="submit"
  >
    <div class="col column q-gutter-y-sm">
      <translated-input
        v-model="name"
        :label
        :locales
        :rules="[(val: unknown) => !!val || t('finance.validation.name')]"
        lazy-rules="ondemand"
        class="col"
        autofocus
        dense
        outlined
        rounded
        hide-bottom-space
        @keydown.esc="emit('cancel')"
      />
      <!-- Folded away until wanted: with several locales it is the bulk of
           the form, and most categories have none. -->
      <translated-input
        v-if="showCaption"
        v-model="caption"
        :label="
          t('finance.field.optional', {
            field: t('finance.categories.caption'),
          })
        "
        :locales
        maxlength="500"
        :autofocus="!initialCaption"
        dense
        outlined
        rounded
        clearable
        hide-bottom-space
        @keydown.esc="emit('cancel')"
      />
      <div v-else>
        <m-btn
          :label="t('finance.categories.addCaption')"
          icon="add"
          size="sm"
          color="primary"
          text
          rounded
          @click="showCaption = true"
        />
      </div>
    </div>
    <m-btn
      icon="check"
      type="submit"
      flat
      round
      color="primary"
      :loading="saving"
      :aria-label="t('finance.action.save')"
    />
    <m-btn
      icon="close"
      flat
      round
      color="on-surface-variant"
      :aria-label="t('finance.action.cancel')"
      @click="emit('cancel')"
    />
  </q-form>
</template>

<script lang="ts" setup>
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';

type Name = string | Record<string, string>;

const {
  label,
  locales,
  initial = undefined,
  initialCaption = undefined,
  save,
} = defineProps<{
  label: string;
  locales: string[];
  /** The current name, when renaming. */
  initial?: Name | undefined;
  initialCaption?: Name | null | undefined;
  /** Stores the name; the form closes once it resolves. */
  save: (name: Name, caption: Name | null) => Promise<unknown>;
}>();

const emit = defineEmits<{ cancel: []; saved: [] }>();

const { t } = useI18n();

const name = ref<Name | undefined>(
  typeof initial === 'object' ? { ...initial } : initial,
);
const caption = ref<Name | undefined>(
  typeof initialCaption === 'object' && initialCaption
    ? { ...initialCaption }
    : (initialCaption ?? undefined),
);
const showCaption = ref(!!initialCaption);
const saving = ref(false);

// Trimmed, with empty translations dropped; nothing left clears it.
function cleanCaption(value: Name | undefined): Name | null {
  if (typeof value === 'string' || value === undefined) {
    return value?.trim() || null;
  }
  const entries = Object.entries(value)
    .map(([locale, text]) => [locale, text.trim()] as const)
    .filter(([, text]) => text);
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

async function submit() {
  if (!name.value) {
    return;
  }
  saving.value = true;
  try {
    await save(name.value, cleanCaption(caption.value));
    emit('saved');
  } catch {
    // Reported by the store.
  } finally {
    saving.value = false;
  }
}
</script>
