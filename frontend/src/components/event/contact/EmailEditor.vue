<template>
  <q-field
    :model-value="model"
    :dense
    class="email-editor"
    :class="singleLine ? '' : 'email-editor__multiline'"
    @focus="onFieldFocus"
    @blur="onFieldBlur"
  >
    <template #control>
      <transition name="fade">
        <!-- Only show editor when focused or with content to prevent the label to float -->
        <div
          v-if="editor && (active || model.length > 0)"
          class="email-editor__layout column fit q-gutter-sm no-wrap"
        >
          <bubble-menu
            v-if="!plainText"
            :editor
            class="col-shrink bubble-menu q-pa-xs"
          >
            <div class="row q-gutter-xs no-wrap">
              <q-btn
                icon="format_bold"
                :color="editor.isActive('bold') ? 'primary' : undefined"
                size="xs"
                round
                unelevated
                @click="editor.chain().focus().toggleBold().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.formatBold') }}
                </q-tooltip>
              </q-btn>
              <q-btn
                icon="format_italic"
                :color="editor.isActive('italic') ? 'primary' : undefined"
                size="xs"
                round
                unelevated
                @click="editor.chain().focus().toggleItalic().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.formatItalic') }}
                </q-tooltip>
              </q-btn>
              <q-btn
                icon="format_underlined"
                :color="editor.isActive('underline') ? 'primary' : undefined"
                size="xs"
                round
                unelevated
                @click="editor.chain().focus().toggleUnderline().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.formatUnderlined') }}
                </q-tooltip>
              </q-btn>
              <q-btn
                icon="strikethrough_s"
                :color="editor.isActive('strike') ? 'primary' : undefined"
                size="xs"
                round
                unelevated
                @click="editor.chain().focus().toggleStrike().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.formatStrikethrough') }}
                </q-tooltip>
              </q-btn>

              <q-separator vertical />

              <!-- TODO Set tooltip -->
              <!-- https://github.com/quasarframework/quasar/issues/16955 -->
              <q-btn-dropdown
                size="xs"
                split
                :menu-offset="[0, 10]"
                dense
                rounded
                unelevated
                @click="toggleTextColor()"
              >
                <template #label>
                  <q-icon
                    name="format_color_text"
                    :style="{ color: colors.text }"
                  />
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatColorText') }}
                  </q-tooltip>
                </template>
                <template #default>
                  <q-color
                    v-model="colors.text"
                    default-view="palette"
                    no-header
                    @click.stop
                    @change="toggleHighLightColor()"
                  />
                </template>
              </q-btn-dropdown>

              <!-- TODO Set tooltip -->
              <!-- https://github.com/quasarframework/quasar/issues/16955 -->
              <q-btn-dropdown
                size="xs"
                split
                :menu-offset="[0, 10]"
                dense
                rounded
                unelevated
                @click="toggleHighLightColor()"
              >
                <template #label>
                  <q-icon
                    name="format_color_fill"
                    :style="{ color: colors.highlight }"
                  />
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatColorFill') }}
                  </q-tooltip>
                </template>
                <template #default>
                  <q-color
                    v-model="colors.highlight"
                    default-view="palette"
                    no-header
                    @click.stop
                    @change="toggleHighLightColor()"
                  />
                </template>
              </q-btn-dropdown>

              <!-- List formats -->
              <template v-if="!singleLine">
                <q-separator vertical />

                <q-btn
                  icon="format_list_bulleted"
                  :color="editor.isActive('bulletList') ? 'primary' : undefined"
                  size="xs"
                  round
                  unelevated
                  @click="editor.chain().focus().toggleBulletList().run()"
                >
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatBulleted') }}
                  </q-tooltip>
                </q-btn>
                <q-btn
                  icon="format_list_numbered"
                  :color="
                    editor.isActive('orderedList') ? 'primary' : undefined
                  "
                  size="xs"
                  round
                  unelevated
                  @click="editor.chain().focus().toggleOrderedList().run()"
                >
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatOrdered') }}
                  </q-tooltip>
                </q-btn>
                <q-btn
                  v-if="editor.can().liftListItem('listItem')"
                  icon="format_indent_decrease"
                  size="xs"
                  round
                  unelevated
                  @click="editor.chain().focus().liftListItem('listItem').run()"
                >
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatIndentDecrease') }}
                  </q-tooltip>
                </q-btn>
                <q-btn
                  v-if="editor.can().sinkListItem('listItem')"
                  icon="format_indent_increase"
                  size="xs"
                  round
                  unelevated
                  @click="editor.chain().focus().sinkListItem('listItem').run()"
                >
                  <q-tooltip :delay="200">
                    {{ t('tooltip.formatIndentIncrease') }}
                  </q-tooltip>
                </q-btn>
              </template>

              <q-separator vertical />

              <q-btn
                icon="format_clear"
                size="xs"
                round
                unelevated
                @click="editor.chain().focus().unsetAllMarks().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.formatClear') }}
                </q-tooltip>
              </q-btn>
            </div>
          </bubble-menu>

          <!-- Action buttons -->
          <div
            v-if="active"
            class="col-shrink row q-gutter-xs"
          >
            <template v-if="tokens.length > 0">
              <q-btn
                :label="t('token.label')"
                icon="add"
                size="xs"
                unelevated
                outline
                rounded
                @click="onAddToken"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.addToken') }}
                </q-tooltip>
              </q-btn>

              <q-btn
                :label="t('condition.label')"
                icon="alt_route"
                size="xs"
                unelevated
                outline
                rounded
                @click="onAddCondition"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.addCondition') }}
                </q-tooltip>
              </q-btn>

              <q-btn
                v-if="canAddElse(editor)"
                :label="t('condition.else')"
                icon="call_split"
                size="xs"
                unelevated
                outline
                rounded
                @click="editor.chain().focus().insertConditionElse().run()"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.addElse') }}
                </q-tooltip>
              </q-btn>

              <q-separator vertical />
            </template>

            <template v-if="!plainText && !singleLine">
              <q-btn
                :label="t('button.label')"
                icon="smart_button"
                size="xs"
                unelevated
                outline
                rounded
                @click="onAddButton"
              >
                <q-tooltip :delay="200">
                  {{ t('tooltip.addButton') }}
                </q-tooltip>
              </q-btn>

              <q-separator vertical />
            </template>

            <q-btn
              icon="undo"
              :disable="!editor.can().undo()"
              round
              outline
              size="xs"
              @click="editor.chain().focus().undo().run()"
            >
              <q-tooltip :delay="200">
                {{ t('tooltip.undo') }}
              </q-tooltip>
            </q-btn>

            <q-btn
              icon="redo"
              :disable="!editor.can().redo()"
              round
              outline
              size="xs"
              @click="editor.chain().focus().redo().run()"
            >
              <q-tooltip :delay="200">
                {{ t('tooltip.redo') }}
              </q-tooltip>
            </q-btn>
          </div>

          <div
            v-if="active"
            class="col-shrink"
          >
            <q-separator inset />
          </div>

          <div class="email-editor__content col">
            <editor-content
              :editor
              class="editor fit"
            />
          </div>
        </div>
      </transition>
    </template>
  </q-field>
</template>

<script lang="ts" setup>
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  useAttrs,
  watch,
} from 'vue';
import type {
  Token,
  TokenItem,
} from '@/components/event/contact/TokenRegistry';
import { flattenTokens } from '@/components/event/contact/TokenRegistry';
import TokenSelectionDialog from '@/components/event/contact/TokenSelectionDialog.vue';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import { BubbleMenu } from '@tiptap/vue-3/menus';
import type { Editor } from '@tiptap/core';
import { Color } from '@tiptap/extension-color';
import { TextStyleKit } from '@tiptap/extension-text-style';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import Underline from '@tiptap/extension-underline';
import Typography from '@tiptap/extension-typography';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Variable, {
  unwrapTemplateVariables,
  wrapTemplateVariables,
  type VariableAttributes,
  type VariableDefinition,
  type VariableList,
} from './VariableNode';
import VariableFallbackDialog from './VariableFallbackDialog.vue';
import EmailButton, { type EmailButtonAttributes } from './ButtonNode';
import ButtonEditDialog from './ButtonEditDialog.vue';
import Condition, { conditionWithoutElseAt } from './ConditionNode';
import ConditionBlock, {
  liftConditionBlocks,
  lowerConditionBlocks,
} from './ConditionBlock';

const quasar = useQuasar();
const { t } = useI18n();
const attrs = useAttrs();

const model = defineModel<string>({
  required: true,
});

const {
  tokens = [],
  singleLine = false,
  plainText = false,
  placeholder,
  dense = true,
} = defineProps<{
  tokens?: TokenItem[];
  plainText?: boolean | undefined;
  singleLine?: boolean | undefined;
  placeholder?: string | undefined;
  /** Off where the editor stands among full-size fields, as in a dialog. */
  dense?: boolean | undefined;
}>();

// Conditions and buttons are blocks of their own; a subject has none.
const blocks = !singleLine && !plainText;

const variables = computed<VariableList>(() =>
  flattenTokens(tokens).map(tokenToVariable),
);

const urlTokens = computed<VariableList>(() =>
  variables.value.filter(({ type }) => type === 'url'),
);

function tokenToVariable(token: Token): VariableDefinition {
  return {
    value: token.value,
    label: token.label,
    category: token.category,
    type: token.type,
    condition: token.condition,
  };
}

const colors = reactive({
  highlight: '#fffe04',
  text: '#ff0000',
});

function toggleTextColor() {
  const currentColor = editor.value?.getAttributes('textStyle').color;
  if (colors.text !== '#000000' && colors.text !== currentColor) {
    editor.value?.chain().focus().setColor(colors.text).run();
  } else {
    editor.value?.chain().focus().unsetColor().run();
  }
}

function toggleHighLightColor() {
  editor.value
    ?.chain()
    .focus()
    .toggleHighlight({ color: colors.highlight })
    .run();
}

const editor = useEditor({
  extensions: [
    StarterKit.configure({
      // Handled separately below so it can be disabled for singleLine.
      hardBreak: false,
    }),
    Document.extend({
      content: singleLine ? 'block' : 'block+',
    }),
    Placeholder.configure({
      placeholder: placeholder ?? t('placeholder'),
    }),
    Underline,
    Color,
    Highlight.configure({
      multicolor: true,
    }),
    TextStyleKit,
    // A single-line field must never contain a line break.
    ...(singleLine ? [] : [HardBreak]),
    Variable.configure({
      variables: variables.value,
      edit: openFallbackDialog,
    }),
    Condition.configure({
      variables: variables.value,
      labels: {
        if: t('condition.if'),
        unless: t('condition.unless'),
        else: t('condition.else'),
        end: t('condition.end'),
      },
      edit: pickCondition,
    }),
    ...(blocks
      ? [
          EmailButton.configure({ edit: openButtonDialog }),
          ConditionBlock.configure({
            variables: variables.value,
            pick: pickCondition,
          }),
        ]
      : []),
    Typography,
  ],
  editorProps: {
    handlePaste: (view, event) => {
      // If plainText is true, we want to paste only the plain text content
      if (!plainText) {
        return false;
      }

      const text = event.clipboardData?.getData('text/plain');

      if (text == null) {
        return false;
      }

      view.dispatch(view.state.tr.insertText(text));

      return true;
    },
  },
  content: toEditor(model.value),
  onUpdate: ({ editor }) => {
    model.value = toTemplate(getEditorValue(editor));
  },
});

onBeforeUnmount(() => {
  editor.value?.destroy();
});

watch(model, (value) => {
  const text = editor.value ? getEditorValue(editor.value) : undefined;
  const isSame = text === value || (text && toTemplate(text) === value);
  if (isSame) {
    return;
  }

  editor.value?.commands.setContent(toEditor(value), {
    emitUpdate: false,
  });
});

function toEditor(template: string): string {
  const html = wrapTemplateVariables(template);
  return blocks ? liftConditionBlocks(html) : html;
}

function toTemplate(html: string): string {
  return unwrapTemplateVariables(blocks ? lowerConditionBlocks(html) : html);
}

function getEditorValue(editor: Editor) {
  return plainText ? editor.getText() : editor.getHTML();
}

watch(
  () => attrs.disable as boolean | undefined,
  // `setEditable`'s `emitUpdate` defaults to `true` and unconditionally
  // re-emits 'update' regardless of whether the doc actually changed —
  // toggling editability isn't a content edit, so suppress it explicitly.
  // Otherwise this clobbers `model` with the editor's current serialization
  // (e.g. an empty doc becomes '<p></p>' instead of the '' it was reset to).
  (disabled) => editor.value?.setEditable(!disabled, false),
);

// The toolbars stay until the press that took focus away is released:
// collapsing them earlier moves the button under the pointer, losing its click.
const active = ref(false);
let pressed = false;
let collapsePending = false;

function onPress() {
  pressed = true;
}

function onRelease() {
  pressed = false;
  if (collapsePending) {
    // After the click the release belongs to.
    setTimeout(() => {
      if (collapsePending) {
        collapsePending = false;
        active.value = false;
      }
    });
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onPress, true);
  document.addEventListener('pointerup', onRelease, true);
  document.addEventListener('pointercancel', onRelease, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPress, true);
  document.removeEventListener('pointerup', onRelease, true);
  document.removeEventListener('pointercancel', onRelease, true);
});

async function onFieldFocus() {
  active.value = true;
  collapsePending = false;
  await nextTick(() => editor.value?.commands.focus());
}

function onFieldBlur() {
  if (pressed) {
    collapsePending = true;
  } else {
    active.value = false;
  }
}

function onAddToken() {
  quasar
    .dialog({
      component: TokenSelectionDialog,
      componentProps: {
        tokens,
      },
    })
    .onOk(({ token }: { token: Token }) => {
      editor.value?.chain().focus().insertVariable(token).run();
    });
}

function pickCondition(): Promise<string | undefined> {
  return new Promise((resolve) => {
    quasar
      .dialog({
        component: TokenSelectionDialog,
        componentProps: { tokens, condition: true },
      })
      .onOk(({ token }: { token: Token }) =>
        resolve(token.condition?.path ?? token.value),
      )
      .onCancel(() => resolve(undefined));
  });
}

async function onAddCondition() {
  const value = await pickCondition();
  if (value) {
    const chain = editor.value?.chain().focus();
    if (blocks) {
      chain?.setConditionBlock({ value }).run();
    } else {
      chain?.insertCondition({ value }).run();
    }
  }
}

function canAddElse(editor: Editor): boolean {
  const { doc, selection } = editor.state;
  return conditionWithoutElseAt(doc, selection.from) !== undefined;
}

function openFallbackDialog(
  attrs: VariableAttributes,
): Promise<string | null | undefined> {
  const label =
    variables.value.find(({ value }) => value === attrs.value)?.label ??
    attrs.value;

  return new Promise((resolve) => {
    quasar
      .dialog({
        component: VariableFallbackDialog,
        componentProps: { label, fallback: attrs.fallback },
      })
      .onOk((fallback: string | null) => resolve(fallback))
      .onCancel(() => resolve(undefined));
  });
}

function openButtonDialog(
  button?: EmailButtonAttributes,
): Promise<EmailButtonAttributes | null | undefined> {
  return new Promise((resolve) => {
    quasar
      .dialog({
        component: ButtonEditDialog,
        componentProps: {
          button,
          urlTokens: urlTokens.value,
        },
      })
      .onOk((result: EmailButtonAttributes | null) => resolve(result))
      .onCancel(() => resolve(undefined));
  });
}

async function onAddButton() {
  const button = await openButtonDialog();
  if (button) {
    editor.value?.chain().focus().insertEmailButton(button).run();
  }
}
</script>

<style lang="scss">
.email-editor {
  .q-field__label {
    padding-left: 10px;
  }
}

/* Form style. The control must not clip: the outlined label floats above it.
   It fills what the error line leaves, so the error stays inside the field. */
.email-editor__multiline {
  .q-field__inner {
    display: flex;
    flex-direction: column;
  }

  .q-field__control {
    display: flex;
    height: auto;
    min-height: 0;
    flex: 1 1 auto;
  }
}

/* One line never scrolls: a token chip is a few pixels taller than the text,
   which the field's padding absorbs. */
.email-editor:not(.email-editor__multiline) {
  .email-editor__content,
  .editor {
    overflow: visible;
  }
}

.email-editor__layout,
.email-editor__content {
  min-height: 0;
}

.email-editor__content {
  overflow-y: auto;
}

.email-editor__content .editor {
  overflow-y: auto;
}

/* Basic editor styles */
.floating-menu {
  border: 1px solid var(--md3-outline-variant);
  border-radius: 20px;
  background-color: var(--md3-surface-container);
}

.variable {
  border: 1px solid var(--md3-outline-variant);
  background-color: var(--md3-surface-container-low);
  color: var(--md3-on-surface);
  display: inline-flex;
  align-items: center;
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 0.9em;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--md3-surface-container-high);
  }

  .variable-label {
    font-weight: bold;
    color: var(--md3-on-surface-variant);
  }

  .variable-category {
    margin-right: 4px;
    font-style: italic;
    color: var(--md3-primary);
  }

  .variable-fallback {
    margin-left: 4px;
    font-style: italic;
    color: var(--md3-on-surface-variant);

    &::before {
      content: '· ';
    }
  }
}

.condition {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 1px solid var(--md3-tertiary);
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 0.85em;
  color: var(--md3-tertiary);
  background-color: var(--md3-surface-container-low);

  &.condition--open {
    cursor: pointer;
  }

  &.ProseMirror-selectednode {
    outline: 2px solid var(--md3-tertiary);
  }

  &.condition--invalid {
    border-color: var(--md3-error);
    color: var(--md3-error);
    text-decoration: line-through;
  }

  .condition-keyword {
    font-weight: 600;
  }

  .variable-category {
    margin-right: 0;
    font-style: italic;
  }

  .condition-label {
    font-weight: bold;
    color: var(--md3-on-surface-variant);
  }
}

/* What a condition inside a sentence sends: underlined, not shaded. */
.condition-branch--then,
.condition-branch--else {
  text-decoration: underline dotted var(--md3-tertiary);
  text-underline-offset: 4px;
}

.condition-branch--else {
  text-decoration-color: var(--md3-outline);
}

.condition-block {
  margin: 0.75em 0;
  border: 1px solid var(--md3-outline-variant);
  border-left: 3px solid var(--md3-tertiary);
  border-radius: 12px;
  background: var(--md3-surface-container-low);
  overflow: hidden;

  &.condition-block--selected {
    outline: 2px solid var(--md3-tertiary);
    outline-offset: 1px;
  }

  > .condition-block__header {
    background: var(--md3-surface-container);
  }
}

.condition-block__content {
  padding: 8px 12px;

  > :first-child {
    margin-top: 0;
  }

  > :last-child {
    margin-bottom: 0;
  }

  // The else branch spans the card, flush with its edges.
  > .condition-else {
    margin: 8px -12px -8px;
    border-top: 1px dashed var(--md3-outline-variant);
  }
}

.email-button {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  margin: 8px 0;
  max-width: 100%;
  cursor: pointer;

  &.ProseMirror-selectednode .email-button__label {
    outline: 2px solid var(--md3-outline);
    outline-offset: 2px;
  }

  .email-button__label {
    background-color: var(--md3-primary);
    color: var(--md3-on-primary);
    border-radius: 6px;
    padding: 10px 24px;
    font-weight: 600;
  }

  .email-button__target {
    color: var(--md3-on-surface-variant);
    font-size: 0.8em;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ProseMirror:focus {
  outline: none;
}

.tiptap {
  box-sizing: border-box;
  min-height: 100%;
  padding: 10px;

  :first-child {
    margin-top: 0;
  }

  // Else the last paragraph's margin overflows the field and shows a scrollbar.
  > :last-child {
    margin-bottom: 0;
  }

  /* List styles */
  ul,
  ol {
    padding: 0 1rem;
    margin: 1.25rem 1rem 1.25rem 0.4rem;

    li p {
      margin-top: 0.25em;
      margin-bottom: 0.25em;
    }
  }

  /* Heading styles */
  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    line-height: 1.1;
    margin-top: 2.5rem;
    text-wrap: pretty;
  }

  h1,
  h2 {
    margin-top: 3.5rem;
    margin-bottom: 1.5rem;
  }

  h1 {
    font-size: 1.4rem;
  }

  h2 {
    font-size: 1.2rem;
  }

  h3 {
    font-size: 1.1rem;
  }

  h4,
  h5,
  h6 {
    font-size: 1rem;
  }

  /* Code and preformatted text styles */
  code {
    background-color: var(--md3-primary-container);
    border-radius: 0.4rem;
    color: var(--md3-on-primary-container);
    font-size: 0.85rem;
    padding: 0.25em 0.3em;
  }

  pre {
    background: var(--md3-surface-container-highest);
    border-radius: 0.5rem;
    color: var(--md3-on-surface);
    font-family: 'JetBrainsMono', monospace;
    margin: 1.5rem 0;
    padding: 0.75rem 1rem;

    code {
      background: none;
      color: inherit;
      font-size: 0.8rem;
      padding: 0;
    }
  }

  blockquote {
    border-left: 3px solid var(--md3-outline-variant);
    margin: 1.5rem 0;
    padding-left: 1rem;
  }

  hr {
    border: none;
    border-top: 1px solid var(--md3-outline-variant);
    margin: 2rem 0;
  }

  /* Placeholder (at the top) */
  p.is-editor-empty:first-child::before {
    color: var(--md3-on-surface-variant);
    content: attr(data-placeholder);
    float: left;
    height: 0;
    pointer-events: none;
  }
}

/* Bubble menu */
.bubble-menu {
  border: 1px solid var(--md3-outline-variant);
  border-radius: 20px;
  background: var(--md3-surface-container);
  z-index: 1;
  /* The format buttons outgrow a phone; scroll them rather than overflow the
     viewport and push the whole page sideways. */
  max-width: calc(100vw - 24px);
  overflow-x: auto;
}

/* Transitions */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>

<i18n lang="yaml" locale="en">
placeholder: 'Type your message here...'

token:
  label: 'Variables'

button:
  label: 'Button'

condition:
  label: 'Condition'
  if: 'If'
  unless: 'Unless'
  else: 'Otherwise'
  end: 'End'

tooltip:
  formatBold: 'Bold'
  formatItalic: 'Italic'
  formatUnderlined: 'Underlined'
  formatStrikethrough: 'Strikethrough'
  formatColorText: 'Text color'
  formatColorFill: 'Highlight color'
  formatBulleted: 'Bulleted list'
  formatOrdered: 'Ordered list'
  formatIndentDecrease: 'Decrease indent'
  formatIndentIncrease: 'Increase indent'
  formatClear: 'Clear formatting'
  addToken: 'Add variable'
  addButton: 'Add button'
  undo: 'Undo'
  redo: 'Redo'
  addCondition: 'Send text only when a variable has a value'
  addElse: 'Add the text sent when the condition is not met'
</i18n>

<i18n lang="yaml" locale="de">
placeholder: 'Gib hier deine Nachricht ein...'

token:
  label: 'Variablen'

button:
  label: 'Button'

condition:
  label: 'Bedingung'
  if: 'Wenn'
  unless: 'Wenn nicht'
  else: 'Sonst'
  end: 'Ende'

tooltip:
  formatBold: 'Fett'
  formatItalic: 'Kursiv'
  formatUnderlined: 'Unterstrichen'
  formatStrikethrough: 'Durchgestrichen'
  formatColorText: 'Textfarbe'
  formatColorFill: 'Hervorhebungsfarbe'
  formatBulleted: 'Aufzählungsliste'
  formatOrdered: 'Nummerierte Liste'
  formatIndentDecrease: 'Einzug verkleinern'
  formatIndentIncrease: 'Einzug vergrößern'
  formatClear: 'Formatierung löschen'
  addToken: 'Variable hinzufügen'
  addButton: 'Button hinzufügen'
  undo: 'Rückgängig'
  redo: 'Wiederholen'
  addCondition: 'Text nur senden, wenn eine Variable einen Wert hat'
  addElse: 'Text hinzufügen, der gesendet wird, wenn die Bedingung nicht zutrifft'
</i18n>

<i18n lang="yaml" locale="fr">
placeholder: 'Tapez votre message ici...'

token:
  label: 'Variables'

button:
  label: 'Bouton'

condition:
  label: 'Condition'
  if: 'Si'
  unless: 'Si non'
  else: 'Sinon'
  end: 'Fin'

tooltip:
  formatBold: 'Gras'
  formatItalic: 'Italique'
  formatUnderlined: 'Souligné'
  formatStrikethrough: 'Barré'
  formatColorText: 'Couleur du texte'
  formatColorFill: 'Couleur de surlignage'
  formatBulleted: 'Liste à puces'
  formatOrdered: 'Liste numérotée'
  formatIndentDecrease: 'Diminuer le retrait'
  formatIndentIncrease: 'Augmenter le retrait'
  formatClear: 'Effacer la mise en forme'
  addToken: 'Ajouter une variable'
  addButton: 'Ajouter un bouton'
  undo: 'Annuler'
  redo: 'Rétablir'
  addCondition: "N'envoyer le texte que si une variable a une valeur"
  addElse: "Ajouter le texte envoyé lorsque la condition n'est pas remplie"
</i18n>

<i18n lang="yaml" locale="pl">
placeholder: 'Wpisz tutaj swoją wiadomość...'

token:
  label: 'Zmienne'

button:
  label: 'Przycisk'

condition:
  label: 'Warunek'
  if: 'Jeśli'
  unless: 'Jeśli nie'
  else: 'W przeciwnym razie'
  end: 'Koniec'

tooltip:
  formatBold: 'Pogrubienie'
  formatItalic: 'Kursywa'
  formatUnderlined: 'Podkreślenie'
  formatStrikethrough: 'Przekreślenie'
  formatColorText: 'Kolor tekstu'
  formatColorFill: 'Kolor tła'
  formatBulleted: 'Lista punktowana'
  formatOrdered: 'Lista numerowana'
  formatIndentDecrease: 'Zmniejsz wcięcie'
  formatIndentIncrease: 'Zwiększ wcięcie'
  formatClear: 'Wyczyść formatowanie'
  addToken: 'Dodaj zmienną'
  addButton: 'Dodaj przycisk'
  undo: 'Cofnij'
  redo: 'Ponów'
  addCondition: 'Wysyłaj tekst tylko, gdy zmienna ma wartość'
  addElse: 'Dodaj tekst wysyłany, gdy warunek nie jest spełniony'
</i18n>

<i18n lang="yaml" locale="cs">
placeholder: 'Zadejte svou zprávu sem...'

token:
  label: 'Proměnné'

button:
  label: 'Tlačítko'

condition:
  label: 'Podmínka'
  if: 'Když'
  unless: 'Když ne'
  else: 'Jinak'
  end: 'Konec'

tooltip:
  formatBold: 'Tučné'
  formatItalic: 'Kurzíva'
  formatUnderlined: 'Podtržené'
  formatStrikethrough: 'Přeškrtnuté'
  formatColorText: 'Barva textu'
  formatColorFill: 'Barva zvýraznění'
  formatBulleted: 'Odrážkový seznam'
  formatOrdered: 'Číslovaný seznam'
  formatIndentDecrease: 'Zmenšit odsazení'
  formatIndentIncrease: 'Zvětšit odsazení'
  formatClear: 'Vymazat formátování'
  addToken: 'Přidat proměnnou'
  addButton: 'Přidat tlačítko'
  undo: 'Zpět'
  redo: 'Znovu'
  addCondition: 'Odeslat text jen tehdy, když má proměnná hodnotu'
  addElse: 'Přidat text, který se odešle, když podmínka neplatí'
</i18n>
