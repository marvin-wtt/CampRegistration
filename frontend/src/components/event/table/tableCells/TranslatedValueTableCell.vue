<template>
  {{ value }}
</template>

<script lang="ts" setup>
import type { TableCellProps } from '@/components/event/table/tableCells/TableCellProps';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { computed } from 'vue';
import { isTranslatableCsvValue } from '@/utils/csvValueFormatter';

const { to } = useObjectTranslation();

const { props: cellProps } = defineProps<TableCellProps>();

const value = computed(() => {
  const value = cellProps.value;

  return isTranslatableCsvValue(value) ? to(value) : value;
});
</script>

<style scoped></style>
