<template>
  <!-- A person with access: avatar, name and email, then chips and actions.
       On phones the chips drop to their own line under the name. -->
  <q-item class="member-row bg-surface-container rounded-lg">
    <q-item-section avatar>
      <q-avatar
        size="40px"
        font-size="14px"
        class="text-weight-medium"
        :color
        :text-color
      >
        <q-icon
          v-if="icon"
          :name="icon"
          size="20px"
        />
        <template v-else>
          {{ initials(name ?? email) }}
        </template>
      </q-avatar>
    </q-item-section>

    <q-item-section>
      <q-item-label class="member-name text-weight-medium">
        <span class="ellipsis">{{ name ?? email }}</span>
        <q-chip
          v-if="selfLabel"
          dense
          square
          color="surface-container-highest"
          text-color="on-surface-variant"
          class="q-ma-none"
          :label="selfLabel"
        />
      </q-item-label>
      <q-item-label
        v-if="name"
        caption
        class="ellipsis"
      >
        {{ email }}
      </q-item-label>
    </q-item-section>

    <q-item-section
      side
      class="member-meta"
    >
      <slot name="meta" />
    </q-item-section>

    <q-item-section
      v-if="$slots.actions"
      side
    >
      <slot name="actions" />
    </q-item-section>
  </q-item>
</template>

<script lang="ts" setup>
import { initials } from '@/utils/initials';

defineProps<{
  name?: string | null | undefined;
  email: string;
  /** Avatar colours, MD3 role names. */
  color: string;
  textColor: string;
  /** Replaces the initials, e.g. for a pending invitation. */
  icon?: string | undefined;
  /** Marks the signed-in user's own row. */
  selfLabel?: string | undefined;
}>();
</script>

<style scoped>
.member-row {
  padding: 0.75rem 1rem;
}

.member-name {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.member-meta {
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
}

@media (max-width: 599px) {
  .member-row {
    flex-wrap: wrap;
  }

  .member-meta {
    order: 5;
    flex: 0 0 100%;
    flex-direction: row-reverse;
    padding-top: 0.5rem;
    padding-left: 56px;
  }
}
</style>
