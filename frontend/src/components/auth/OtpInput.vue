<template>
  <!-- One native input carries the value (paste, autofill, Enter-to-submit);
       it sits invisibly on top of the drawn slots. -->
  <div
    class="otp"
    :class="{ 'otp--disabled': disable }"
  >
    <div
      v-for="i in length"
      :key="i"
      class="otp-slot rounded-md"
      :class="{
        'otp-slot--active': focused && i - 1 === activeIndex,
        'otp-slot--error': hasError,
      }"
    >
      {{ model?.[i - 1] ?? '' }}
      <span
        v-if="focused && i - 1 === activeIndex && !model?.[i - 1]"
        class="otp-caret"
      />
    </div>

    <input
      ref="input"
      :value="model"
      :maxlength="length"
      :disabled="disable"
      :aria-invalid="hasError"
      class="otp-native"
      type="text"
      name="otp"
      inputmode="numeric"
      autocomplete="one-time-code"
      autofocus
      spellcheck="false"
      @input="onInput"
      @focus="onFocus"
      @blur="focused = false"
      @select="moveCaretToEnd"
      @click="moveCaretToEnd"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { useFormChild } from 'quasar';

const model = defineModel<string>({ default: '' });

const {
  length = 6,
  required = false,
  disable = false,
} = defineProps<{
  length?: number;
  required?: boolean;
  disable?: boolean;
}>();

const input = useTemplateRef<HTMLInputElement>('input');
const focused = ref<boolean>(false);
const hasError = ref<boolean>(false);

const activeIndex = computed(() => Math.min(model.value.length, length - 1));

useFormChild({
  validate: () => {
    hasError.value = required && model.value.length !== length;
    return !hasError.value;
  },
  resetValidation: () => {
    hasError.value = false;
  },
  requiresQForm: false,
});

function onInput(event: Event) {
  const target = event.target as HTMLInputElement;
  const digits = target.value.replace(/\D/g, '').slice(0, length);
  // Write back so rejected characters never show up in the field
  target.value = digits;
  model.value = digits;
  hasError.value = false;
}

function onFocus() {
  focused.value = true;
  moveCaretToEnd();
}

// Digits are entered and removed only at the end, like the slots show
function moveCaretToEnd() {
  const el = input.value;
  if (el) {
    el.setSelectionRange(el.value.length, el.value.length);
  }
}
</script>

<style scoped lang="scss">
.otp {
  position: relative;
  display: flex;
  gap: 0.5rem;
  // Shrink to the slots so the native input doesn't overhang them
  width: fit-content;
  max-width: 100%;
  margin: 0 auto;
}

.otp--disabled {
  opacity: 0.38;
}

.otp-slot {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  flex: 0 1 auto;
  min-width: 0;
  height: 3.5rem;
  border: 1px solid var(--md3-outline);
  background: var(--md3-surface-container-highest);
  color: var(--md3-on-surface);
  font-size: 1.5rem;
  font-variant-numeric: tabular-nums;
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}

.otp-slot--active {
  border-color: var(--md3-primary);
  box-shadow: inset 0 0 0 1px var(--md3-primary);
}

.otp-slot--error {
  border-color: var(--md3-error);
}

.otp-caret {
  width: 2px;
  height: 1.5rem;
  background: var(--md3-primary);
  animation: otp-blink 1s steps(1) infinite;
}

@keyframes otp-blink {
  50% {
    opacity: 0;
  }
}

.otp-native {
  position: absolute;
  inset: 0;
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: transparent;
  caret-color: transparent;
  font-size: 16px; // ≥16px keeps iOS from zooming on focus
  cursor: text;

  &::selection {
    background: transparent;
  }
}
</style>
