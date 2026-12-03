<template>
  <div class="danger-icon row items-center justify-center">
    <q-icon
      :name
      size="20px"
    />
  </div>
</template>

<script lang="ts" setup>
defineProps<{
  name: string;
}>();
</script>

<style lang="scss" scoped>
.danger-icon {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--md3-error-container);
  color: var(--md3-on-error-container);
}
</style>
