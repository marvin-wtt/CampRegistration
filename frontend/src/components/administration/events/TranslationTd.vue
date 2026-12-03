<template>
  <q-td :props="props.props">
    <div
      v-if="expand"
      class="column"
    >
      <div
        v-for="[locale, value] in Object.entries(text ?? {})"
        :key="locale"
        class="row content-center no-wrap"
      >
        <q-icon
          v-if="locale === DEFAULT_LOCALE_KEY"
          name="language"
          size="sm"
          class="q-pr-md"
        />
        <country-icon
          v-else
          :locale
          class="q-pr-md"
        />

        <span class="self-center">
          {{ value }}
        </span>
      </div>
    </div>

    <template v-else-if="text">
      {{ to(text) }}
    </template>
    <template v-else>
      {{ props.props.value }}
    </template>
  </q-td>
</template>

<script lang="ts" setup>
import type { QTableBodyCellProps } from '@/types/quasar/QTableBodyCellProps';
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { computed } from 'vue';
import {
  DEFAULT_LOCALE_KEY,
  type PerGroup,
  type Translatable,
} from '@camp-registration/common/entities';

const { to } = useObjectTranslation();

// A translatable, or a per-group value, which may be the same bare value for
// every group.
const props = defineProps<{
  props: QTableBodyCellProps<Translatable | PerGroup<string | number>>;
}>();

// Untranslated text alone has nothing to expand into.
const expand = computed<boolean>(() => {
  return (
    props.props.expand &&
    !!text.value &&
    Object.keys(text.value).some((key) => key !== DEFAULT_LOCALE_KEY)
  );
});

// Null for a bare value, which is shown as it is.
const text = computed<Translatable | null>(() => {
  const value = props.props.value;
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  return Object.keys(value)
    .sort()
    .reduce<Record<string, string>>((obj, key) => {
      const entry = value[key];
      if (entry !== undefined && entry !== '') {
        obj[key] = String(entry);
      }
      return obj;
    }, {});
});
</script>

<style scoped></style>
