<template>
  <div
    v-if="isElse"
    class="condition-bar row items-center no-wrap"
  >
    <q-icon
      name="subdirectory_arrow_right"
      size="16px"
      class="condition-bar__icon"
    />
    <span class="condition-bar__keyword">{{ t('else') }}</span>
    <q-space />
    <q-btn
      v-if="editable"
      :aria-label="t('removeElse')"
      icon="close"
      size="sm"
      flat
      round
      dense
      @click="remove"
    >
      <q-tooltip :delay="300">{{ t('removeElse') }}</q-tooltip>
    </q-btn>
  </div>

  <div
    v-else
    class="condition-bar row items-center"
  >
    <q-icon
      name="alt_route"
      size="16px"
      class="condition-bar__icon"
    />
    <span class="condition-bar__keyword">{{ t('if') }}</span>
    <button
      type="button"
      class="variable condition-bar__variable"
      :disabled="!editable"
      @click="changeValue"
    >
      <span
        v-if="variable?.category"
        class="variable-category"
      >
        {{ variable.category }}
      </span>
      <span class="variable-label">{{ variable?.label ?? attrs.value }}</span>
      <q-tooltip :delay="300">{{ t('change') }}</q-tooltip>
    </button>
    <button
      type="button"
      class="condition-bar__chip"
      :disabled="!editable"
    >
      {{ testLabel }}
      <q-icon
        v-if="editable"
        name="arrow_drop_down"
        size="18px"
      />
      <q-menu
        v-if="editable"
        no-refocus
        auto-close
      >
        <q-list dense>
          <q-item
            v-for="option in tests"
            :key="option.value"
            :active="option.value === test"
            clickable
            @click="setTest(option.value)"
          >
            <q-item-section>{{ option.label }}</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </button>
    <button
      v-if="target?.type === 'choice' && attrs.operator"
      type="button"
      class="condition-bar__chip condition-bar__operand"
      :disabled="!editable"
    >
      {{ choiceLabel }}
      <q-icon
        v-if="editable"
        name="arrow_drop_down"
        size="18px"
      />
      <q-menu
        v-if="editable"
        no-refocus
        auto-close
      >
        <q-list dense>
          <q-item
            v-for="choice in choices"
            :key="choice.value"
            :active="choice.value === operand"
            clickable
            @click="setOperand(choice.value)"
          >
            <q-item-section>{{ choice.label }}</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </button>
    <input
      v-else-if="attrs.operator"
      v-model.number="draft"
      :disabled="!editable"
      :aria-label="t('number')"
      class="condition-bar__chip condition-bar__operand condition-bar__number"
      type="number"
      @blur="commitDraft"
      @keydown.enter.prevent="commitDraft"
    />
    <q-space />
    <q-btn
      v-if="editable"
      :aria-label="t('actions')"
      icon="more_vert"
      size="sm"
      flat
      round
      dense
    >
      <q-menu
        v-model="menu"
        no-refocus
      >
        <q-list
          dense
          style="min-width: 220px"
        >
          <q-item
            clickable
            @click="changeValue"
          >
            <q-item-section avatar>
              <q-icon name="edit" />
            </q-item-section>
            <q-item-section>{{ t('change') }}</q-item-section>
          </q-item>
          <q-item
            v-if="!hasElse"
            clickable
            @click="addElse"
          >
            <q-item-section avatar>
              <q-icon name="subdirectory_arrow_right" />
            </q-item-section>
            <q-item-section>{{ t('addElse') }}</q-item-section>
          </q-item>
          <q-separator />
          <q-item
            clickable
            @click="unwrap"
          >
            <q-item-section avatar>
              <q-icon name="layers_clear" />
            </q-item-section>
            <q-item-section>{{ t('unwrap') }}</q-item-section>
          </q-item>
          <q-item
            clickable
            class="text-error"
            @click="remove"
          >
            <q-item-section avatar>
              <q-icon name="delete" />
            </q-item-section>
            <q-item-section>{{ t('remove') }}</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </q-btn>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Editor } from '@tiptap/core';
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model';
import { TextSelection, type Transaction } from '@tiptap/pm/state';
import type { ConditionBlockOptions } from './ConditionBlock';
import {
  conditionVariable,
  fromLiteral,
  toLiteral,
  type ConditionAttributes,
  type ConditionOperator,
} from './ConditionNode';

const { editor, node, getPos, options } = defineProps<{
  editor: Editor;
  node: ProseMirrorNode;
  getPos: () => number | undefined;
  options: ConditionBlockOptions;
}>();

const { t } = useI18n();

// The view may not exist yet while it creates this header.
const editable = editor.options.editable;

const isElse = computed(() => node.type.name === 'conditionElse');
const attrs = computed(() => node.attrs as ConditionAttributes);

const variable = computed(() =>
  conditionVariable(options.variables, attrs.value.value),
);
const target = computed(() => variable.value?.condition);

type Test = 'present' | 'empty' | ConditionOperator;

const test = computed<Test>(
  () =>
    attrs.value.operator ??
    (attrs.value.helper === 'unless' ? 'empty' : 'present'),
);

// Comparisons only where they mean something: choices by value, numbers by size.
const tests = computed(() => {
  const type = target.value?.type;
  const operators: Test[] = [
    'present',
    'empty',
    ...(type === 'choice' ? (['eq', 'ne'] as const) : []),
    ...(type === 'number' ? (['eq', 'ne', 'gt', 'lt'] as const) : []),
  ];
  return operators.map((value) => ({ value, label: t(`test.${value}`) }));
});

const testLabel = computed(
  () => tests.value.find(({ value }) => value === test.value)?.label,
);

const choiceLabel = computed(
  () =>
    choices.value.find(({ value }) => value === operand.value)?.label ??
    operand.value,
);

const choices = computed(() =>
  (target.value?.choices ?? []).filter(
    ({ value }) => toLiteral(value) !== null,
  ),
);

const operand = computed(() =>
  attrs.value.operand == null ? null : fromLiteral(attrs.value.operand),
);

function setTest(next: Test) {
  if (next === 'present' || next === 'empty') {
    setAttrs({
      helper: next === 'present' ? 'if' : 'unless',
      operator: null,
      operand: null,
    });
    return;
  }

  // A value of the other kind makes no sense to keep.
  const keep =
    target.value?.type === 'number'
      ? typeof operand.value === 'number'
      : choices.value.some(({ value }) => value === operand.value);
  setAttrs({
    helper: 'if',
    operator: next,
    operand: keep
      ? (attrs.value.operand ?? null)
      : toLiteral(
          target.value?.type === 'number' ? 0 : (choices.value[0]?.value ?? ''),
        ),
  });
}

// Typed into freely; written to the template once left, not per keystroke.
const draft = ref<number | string | null>(null);
watch(operand, (value) => (draft.value = value), { immediate: true });

function commitDraft() {
  if (typeof draft.value === 'number' && draft.value !== operand.value) {
    setOperand(draft.value);
  }
}

function setOperand(value: string | number) {
  const literal = toLiteral(value);
  if (literal !== null) {
    setAttrs({ operand: literal });
  }
}

const hasElse = computed(() => node.lastChild?.type.name === 'conditionElse');

const menu = ref(false);

function change(apply: (tr: Transaction, pos: number) => void) {
  menu.value = false;
  const pos = getPos();
  if (pos === undefined) {
    return;
  }
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      apply(tr, pos);
      return true;
    })
    .run();
}

function setAttrs(next: Partial<ConditionAttributes>) {
  change((tr, pos) =>
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...next }),
  );
}

async function changeValue() {
  menu.value = false;
  const value = await options.pick();
  if (value) {
    // Another variable has other values to compare.
    setAttrs({ value, helper: 'if', operator: null, operand: null });
  }
}

function remove() {
  change((tr, pos) => tr.delete(pos, pos + node.nodeSize));
}

function addElse() {
  const { schema } = editor.state;
  change((tr, pos) => {
    const end = pos + node.nodeSize - 1;
    tr.insert(
      end,
      schema.nodes.conditionElse!.create(
        null,
        schema.nodes.paragraph!.create(),
      ),
    );
    tr.setSelection(TextSelection.create(tr.doc, end + 2));
  });
}

/** Keeps what the condition sends when met, as plain paragraphs. */
function unwrap() {
  const kept: ProseMirrorNode[] = [];
  node.forEach((child) => {
    if (child.type.name !== 'conditionElse') {
      kept.push(child);
    }
  });
  change((tr, pos) =>
    tr.replaceWith(pos, pos + node.nodeSize, Fragment.from(kept)),
  );
}
</script>

<style lang="scss" scoped>
.condition-bar {
  gap: 6px;
  min-height: 32px;
  padding: 2px 4px 2px 10px;
  font-size: 0.85em;
  color: var(--md3-on-surface-variant);
  user-select: none;
}

.condition-bar__icon,
.condition-bar__keyword {
  color: var(--md3-tertiary);
}

.condition-bar__keyword {
  font-weight: 600;
}

.condition-bar__variable {
  font: inherit;
  cursor: pointer;

  &:disabled {
    cursor: default;
  }
}

// Plain chips: Quasar fields bring the theme's outline, too tall for a bar.
.condition-bar__chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 26px;
  padding: 0 4px 0 10px;
  border: 1px solid var(--md3-outline-variant);
  border-radius: 13px;
  background-color: var(--md3-surface-container-low);
  color: var(--md3-on-surface);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;

  &:hover:not(:disabled) {
    background-color: var(--md3-surface-container-high);
  }

  &:focus-visible {
    outline: 2px solid var(--md3-primary);
    outline-offset: 1px;
  }

  &:disabled {
    padding-right: 10px;
    cursor: default;
  }
}

.condition-bar__operand {
  font-weight: 600;
}

.condition-bar__number {
  width: 80px;
  padding-right: 10px;
  cursor: text;
  outline: none;

  &:focus {
    border-color: var(--md3-primary);
  }
}
</style>

<i18n lang="yaml" locale="en">
if: 'If'
else: 'Otherwise'
change: 'Change variable'
addElse: 'Add otherwise'
removeElse: 'Remove otherwise'
unwrap: 'Remove condition, keep text'
remove: 'Delete condition and text'
actions: 'Condition actions'
test:
  present: 'has a value'
  empty: 'is empty'
  eq: 'is'
  ne: 'is not'
  gt: 'is greater than'
  lt: 'is less than'
number: 'Value'
</i18n>

<i18n lang="yaml" locale="de">
if: 'Wenn'
else: 'Sonst'
change: 'Variable ändern'
addElse: '„Sonst“ hinzufügen'
removeElse: '„Sonst“ entfernen'
unwrap: 'Bedingung entfernen, Text behalten'
remove: 'Bedingung samt Text löschen'
actions: 'Aktionen der Bedingung'
test:
  present: 'hat einen Wert'
  empty: 'ist leer'
  eq: 'ist gleich'
  ne: 'ist ungleich'
  gt: 'ist größer als'
  lt: 'ist kleiner als'
number: 'Wert'
</i18n>

<i18n lang="yaml" locale="fr">
if: 'Si'
else: 'Sinon'
change: 'Changer la variable'
addElse: 'Ajouter « sinon »'
removeElse: 'Supprimer « sinon »'
unwrap: 'Supprimer la condition, garder le texte'
remove: 'Supprimer la condition et le texte'
actions: 'Actions de la condition'
test:
  present: 'a une valeur'
  empty: 'est vide'
  eq: 'est'
  ne: "n'est pas"
  gt: 'est supérieur à'
  lt: 'est inférieur à'
number: 'Valeur'
</i18n>

<i18n lang="yaml" locale="pl">
if: 'Jeśli'
else: 'W przeciwnym razie'
change: 'Zmień zmienną'
addElse: 'Dodaj „w przeciwnym razie”'
removeElse: 'Usuń „w przeciwnym razie”'
unwrap: 'Usuń warunek, zachowaj tekst'
remove: 'Usuń warunek wraz z tekstem'
actions: 'Akcje warunku'
test:
  present: 'ma wartość'
  empty: 'jest pusta'
  eq: 'jest'
  ne: 'nie jest'
  gt: 'jest większa niż'
  lt: 'jest mniejsza niż'
number: 'Wartość'
</i18n>

<i18n lang="yaml" locale="cs">
if: 'Když'
else: 'Jinak'
change: 'Změnit proměnnou'
addElse: 'Přidat „jinak“'
removeElse: 'Odebrat „jinak“'
unwrap: 'Odebrat podmínku, ponechat text'
remove: 'Smazat podmínku i s textem'
actions: 'Akce podmínky'
test:
  present: 'má hodnotu'
  empty: 'je prázdná'
  eq: 'je'
  ne: 'není'
  gt: 'je větší než'
  lt: 'je menší než'
number: 'Hodnota'
</i18n>
