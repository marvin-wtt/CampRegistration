<template>
  <!-- One compact field, however many categories: grouped like the editor,
       searchable, and long names wrap in the list. -->
  <q-select
    v-model="model"
    :options="filtered"
    :label="label ?? t('finance.field.category')"
    option-value="value"
    option-label="label"
    emit-value
    map-options
    use-input
    fill-input
    hide-selected
    input-debounce="0"
    clearable
    outlined
    rounded
    hide-bottom-space
    data-test="finance-category"
    @filter="onFilter"
  >
    <template #option="{ opt, itemProps }">
      <div
        v-if="opt.header"
        class="category-header"
      >
        <div class="text-label-medium">{{ opt.label }}</div>
        <div
          v-if="opt.caption"
          class="text-caption"
        >
          {{ opt.caption }}
        </div>
      </div>
      <q-item
        v-else
        v-bind="itemProps"
        class="category-option"
        :class="{
          'category-option--first': opt.first,
          'category-option--last': opt.last,
        }"
      >
        <q-item-section>
          <q-item-label>{{ opt.label }}</q-item-label>
          <q-item-label
            v-if="opt.caption"
            caption
            >{{ opt.caption }}</q-item-label
          >
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item>
        <q-item-section class="text-on-surface-variant">
          {{ t('finance.field.noCategoryMatch') }}
        </q-item-section>
      </q-item>
    </template>
  </q-select>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FinanceCategory } from '@camp-registration/common/entities';
import { groupCategories } from '@/composables/financeFormat';
import { useObjectTranslation } from '@/composables/objectTranslation';

const {
  categories,
  keep = null,
  label = undefined,
} = defineProps<{
  categories: readonly FinanceCategory[];
  /** Defaults to "Category". */
  label?: string | undefined;
  /** An archived category the expense already has: still shown, still picked. */
  keep?: string | null;
}>();

const model = defineModel<string | null>({ required: true });

const { t } = useI18n();
const { to } = useObjectTranslation();

const groups = computed(() =>
  groupCategories(
    categories.filter((c) => c.archivedAt === null || c.id === keep),
  )
    .map((group) => ({
      ...group,
      // Groups themselves never hold expenses.
      categories: group.categories.filter(
        (c) => !categories.some((child) => child.parentId === c.id),
      ),
    }))
    .filter((group) => group.categories.length > 0),
);

interface Option {
  value: string;
  label: string;
  caption?: string | undefined;
  /** A group's heading in the list; never picked. */
  header?: boolean;
  /** Ends of a group's block, which get its rounded corners. */
  first?: boolean;
  last?: boolean;
  disable?: boolean;
}

/** Options per group, its heading first; matched by name or group name. */
function optionsMatching(needle: string): Option[] {
  return groups.value.flatMap((group) => {
    const groupLabel = group.group ? to(group.group.name) : null;
    const groupMatches =
      groupLabel !== null && groupLabel.toLocaleLowerCase().includes(needle);
    const items: Option[] = group.categories
      .map((c) => ({
        value: c.id,
        label: to(c.name),
        caption: c.caption ? to(c.caption) : undefined,
      }))
      .filter(
        (o) =>
          groupMatches ||
          o.label.toLocaleLowerCase().includes(needle) ||
          o.caption?.toLocaleLowerCase().includes(needle),
      )
      .map((o, i, all) => ({
        ...o,
        first: i === 0,
        last: i === all.length - 1,
      }));
    if (items.length === 0) {
      return [];
    }
    return groupLabel
      ? [
          {
            value: `group:${group.group?.id ?? ''}`,
            label: groupLabel,
            caption: group.group?.caption ? to(group.group.caption) : undefined,
            header: true,
            disable: true,
          },
          ...items,
        ]
      : items;
  });
}

// Derived, so categories loaded or changed while open are listed too.
const needle = ref('');
const filtered = computed(() => optionsMatching(needle.value));

function onFilter(value: string, update: (fn: () => void) => void) {
  update(() => {
    needle.value = value.trim().toLocaleLowerCase();
  });
}
</script>

<style scoped>
/* Each group is a segmented block, like the expense list; its label sits
   above it. Selectors must outrank the MD3 menu item styles. */
.category-header {
  padding: 16px 16px 6px;
  color: var(--md3-on-surface-variant);
}

.q-item.category-option {
  min-height: 40px;
  margin-top: 2px;
  border-radius: 4px;
}

.q-item.category-option:not(.q-item--active) {
  background: var(--md3-surface-container-high);
}

.q-item.category-option--first {
  margin-top: 0;
  border-top-left-radius: 16px;
  border-top-right-radius: 16px;
}

.q-item.category-option--last {
  border-bottom-left-radius: 16px;
  border-bottom-right-radius: 16px;
}

.category-option .q-item__label:not(.q-item__label--caption) {
  font-weight: 400;
}
</style>
