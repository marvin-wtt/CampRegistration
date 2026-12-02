<template>
  <div class="row">
    <div
      class="col"
      style="display: grid"
    >
      <transition name="translation-fade">
        <!-- Single input -->
        <div
          v-if="!useTranslations || !enabled"
          class="layer1"
        >
          <q-input
            v-model="value"
            :model-modifiers="modifiers"
            v-bind="inputProps"
            :autofocus="props.autofocus"
          >
            <!-- Parent slots -->
            <template
              v-for="(_, name) in slots"
              :key="name"
              #[name]
            >
              <slot :name />
            </template>
          </q-input>
        </div>

        <!-- Translated input -->
        <div
          v-else
          class="layer2 row no-wrap items-stretch"
        >
          <!-- Field icon rendered once for the whole locale group -->
          <div
            v-if="slots.before"
            class="column justify-center translation-before"
          >
            <slot name="before" />
          </div>

          <div class="translation-group column col">
            <template v-if="modifiers.number">
              <!-- Numeric inputs -->
              <q-input
                v-for="(locale, index) in shownKeys"
                :key="locale"
                v-model.number="translations[locale]"
                v-bind="inputProps"
                :autofocus="props.autofocus && index === 0"
                :lang="languageOf(locale) ?? undefined"
                :aria-label="fieldAriaLabel(locale)"
                :disable="Boolean(props.disable) || isAutoTranslating(locale)"
                :loading="Boolean(props.loading) || isAutoTranslating(locale)"
                :clearable="!canRemove(locale)"
                @clear="clearTranslation(locale)"
              >
                <template #prepend>
                  <slot
                    v-if="slots.prepend"
                    name="prepend"
                  />
                  <div class="locale-marker row items-center no-wrap">
                    <country-icon v-bind="flagProps(locale)" />
                    <span class="locale-code">
                      {{ locale.toUpperCase() }}
                    </span>
                    <q-tooltip>
                      {{ localeName(locale) }}
                    </q-tooltip>
                  </div>
                </template>

                <template
                  v-if="
                    canAutoTranslate(locale) ||
                    canRemove(locale) ||
                    slots.append
                  "
                  #append
                >
                  <q-btn
                    v-if="canAutoTranslate(locale)"
                    icon="auto_awesome"
                    round
                    flat
                    dense
                    size="sm"
                    class="translate-action"
                    :disable="autoTranslating"
                    :loading="isAutoTranslating(locale)"
                    @click.stop="autoTranslateInto(locale)"
                  >
                    <q-tooltip>
                      {{ t('autoTranslate') }}
                    </q-tooltip>
                  </q-btn>
                  <q-btn
                    v-if="canRemove(locale)"
                    icon="close"
                    round
                    flat
                    dense
                    size="sm"
                    class="translate-action"
                    :disable="Boolean(props.disable)"
                    :aria-label="
                      t('removeLocale', { language: localeName(locale) })
                    "
                    :data-test="`remove-translation-${locale}`"
                    @click.stop="clearTranslation(locale)"
                  >
                    <q-tooltip>
                      {{ t('removeLocale', { language: localeName(locale) }) }}
                    </q-tooltip>
                  </q-btn>
                  <slot
                    v-if="slots.append"
                    name="append"
                  />
                </template>

                <!-- Parent slots (locale flag replaces the field icon here) -->
                <template
                  v-for="(_, name) in translatedSlots"
                  :key="name"
                  #[name]
                >
                  <slot :name />
                </template>
              </q-input>
            </template>
            <!-- Other inputs -->
            <template v-else>
              <q-input
                v-for="(locale, index) in shownKeys"
                :key="locale"
                v-model="translations[locale]"
                v-bind="inputProps"
                :autofocus="props.autofocus && index === 0"
                @focus="focusedKey = locale"
                @blur="focusedKey = null"
                :lang="languageOf(locale) ?? undefined"
                :aria-label="fieldAriaLabel(locale)"
                :disable="Boolean(props.disable) || isAutoTranslating(locale)"
                :loading="Boolean(props.loading) || isAutoTranslating(locale)"
                :clearable="!canRemove(locale)"
                @clear="clearTranslation(locale)"
              >
                <template #prepend>
                  <slot
                    v-if="slots.prepend"
                    name="prepend"
                  />
                  <div class="locale-marker row items-center no-wrap">
                    <q-icon
                      v-if="isDefaultKey(locale)"
                      name="language"
                      size="sm"
                    />
                    <country-icon
                      v-else
                      v-bind="flagProps(locale)"
                    />
                    <span class="locale-code">{{ localeCode(locale) }}</span>
                    <q-tooltip>{{ localeName(locale) }}</q-tooltip>
                  </div>
                </template>

                <template
                  v-if="
                    canAutoTranslate(locale) ||
                    canRemove(locale) ||
                    slots.append
                  "
                  #append
                >
                  <q-btn
                    v-if="canAutoTranslate(locale)"
                    icon="auto_awesome"
                    round
                    flat
                    dense
                    size="sm"
                    class="translate-action"
                    :disable="autoTranslating"
                    :loading="isAutoTranslating(locale)"
                    @click.stop="autoTranslateInto(locale)"
                  >
                    <q-tooltip>{{ t('autoTranslate') }}</q-tooltip>
                  </q-btn>
                  <q-btn
                    v-if="canRemove(locale)"
                    icon="close"
                    round
                    flat
                    dense
                    size="sm"
                    class="translate-action"
                    :disable="Boolean(props.disable)"
                    :aria-label="
                      t('removeLocale', { language: localeName(locale) })
                    "
                    :data-test="`remove-translation-${locale}`"
                    @click.stop="clearTranslation(locale)"
                  >
                    <q-tooltip>
                      {{ t('removeLocale', { language: localeName(locale) }) }}
                    </q-tooltip>
                  </q-btn>
                  <slot
                    v-if="slots.append"
                    name="append"
                  />
                </template>

                <!-- Parent slots (locale flag replaces the field icon here) -->
                <template
                  v-for="(_, name) in translatedSlots"
                  :key="name"
                  #[name]
                >
                  <slot :name />
                </template>
              </q-input>
            </template>
            <!-- One language at a time: with many locales a field each would be
                 a long list, so the author adds the ones they write in. -->
            <div
              v-if="missingKeys.length"
              class="row"
              data-test="add-translation"
            >
              <add-locale-menu
                :locales="missingKeys"
                :disable="Boolean(props.disable)"
                @add="addLocale"
              />
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- Actions -->
    <div
      v-if="enabled && !props.always"
      class="col-shrink column actions q-pl-sm"
    >
      <translation-toggle-btn v-model="useTranslations" />
    </div>
  </div>
</template>

<script lang="ts" setup>
import CountryIcon from '@/components/common/localization/CountryIcon.vue';
import AddLocaleMenu from '@/components/common/localization/AddLocaleMenu.vue';
import { computed, ref, watch } from 'vue';
import { type QInputProps } from 'quasar';
import TranslationToggleBtn from '@/components/common/inputs/TranslationToggleBtn.vue';
import { useI18n } from 'vue-i18n';
import {
  type ForwardedFieldSlots,
  usePassthroughProps,
} from '@/composables/passthroughProps';
import { useTranslationStore } from '@/stores/translation-store';
import { COUNTRY_LOCALES } from '@/i18n/locales';
import { useAddedLocales, useLanguageName } from '@/composables/addedLocales';
import { DEFAULT_LOCALE_KEY } from '@camp-registration/common/entities';

type Translations = Record<string, string | number>;
type ModelValueType = undefined | null | string | number | Translations;

interface Props extends Omit<
  QInputProps,
  'modelValue' | 'onUpdate:modelValue'
> {
  // The keys of the translated value: languages (`locales`) or, for texts
  // stored per country such as an event's own, countries (`countries`).
  locales?: string[] | undefined;
  countries?: string[] | undefined;
  // Keep the translated inputs on, without the toggle to leave them
  always?: boolean | undefined;
  defaultUntranslated?: boolean | undefined;
  // Suppress the auto-translate action (and its automatic run when
  // switching to per-locale input) without affecting per-locale editing
  // itself — for values that can differ per locale but aren't language text,
  // e.g. a number.
  noTranslation?: boolean | undefined;
  // Show the user's language and those with text, adding others one at a
  // time. Ignored with `countries`: every country group needs its own value.
  addLanguages?: boolean | undefined;
  // A `PerGroup` value: a single value is stored bare. Otherwise the value is
  // a `Translatable`, and a single text is stored under its `default` key.
  perGroup?: boolean | undefined;
  // A native attribute, not a QInput prop — declared so it is forwarded to the
  // inputs instead of falling through to the wrapper's root element.
  placeholder?: string | undefined;
}

// Global scope for the `country.*` lookup in localeName() below — explicit
// because this component also has its own local i18n messages (for the
// auto-translate tooltip), which flips useI18n()'s default scope to 'local'.
// eslint-disable-next-line @typescript-eslint/unbound-method
const { locale, t: tGlobal, te } = useI18n({ useScope: 'global' });
const { t } = useI18n();

// Availability is checked once by the store itself; see translation-store.ts.
// `noTranslation` opts a field out on top of that — e.g. a number field can
// still carry a different value per locale, but running it through a
// language-translation API makes no sense.
const translationStore = useTranslationStore();
const translationAvailable = computed<boolean>(
  () =>
    !props.noTranslation &&
    !props.perGroup &&
    translationStore.available === true,
);

const [model, modifiers] = defineModel<ModelValueType>();
const slots = defineSlots<ForwardedFieldSlots>();

const props = withDefaults(defineProps<Props>(), {
  locales: () => [],
  always: false,
  defaultUntranslated: false,
  noTranslation: false,
  addLanguages: false,
  perGroup: false,
});

// `autofocus` goes to the first input only: on each of them, the last
// would win, and the first would lose focus and show its rule's error.
const inputProps = usePassthroughProps(props, [
  'autofocus',
  'locales',
  'countries',
  'always',
  'defaultUntranslated',
  'noTranslation',
  'addLanguages',
  'perGroup',
]);

const keys = computed<string[]>(() => props.countries ?? props.locales);

// The language a key's text is written in, as the translation API expects;
// unknown for the untranslated text.
function languageOf(key: string): string | undefined {
  if (isDefaultKey(key)) {
    return undefined;
  }

  return props.countries ? (COUNTRY_LOCALES[key] ?? key) : key;
}

function isDefaultKey(key: string): boolean {
  return !props.perGroup && key === DEFAULT_LOCALE_KEY;
}

function localeCode(key: string): string {
  return isDefaultKey(key) ? t('defaultCode') : key.toUpperCase();
}

function flagProps(key: string) {
  return props.countries ? { country: key } : { locale: key };
}

const useTranslations = ref(defaultUseTranslations());
const value = ref<string | number>(defaultValue());
const translations = ref<Translations>(defaultTranslations());

const enabled = computed<boolean>(() => {
  return keys.value.length > 1;
});

const addsLocales = computed<boolean>(
  () => props.addLanguages && !props.countries,
);

const addedLocales = useAddedLocales(keys, () =>
  keys.value.filter((key) => hasContent(translations.value[key])),
);

// The untranslated text stays the catch-all for every locale without its own,
// so it is shown first while it has content.
function defaultHasText(): boolean {
  return !props.perGroup && hasContent(translations.value[DEFAULT_LOCALE_KEY]);
}

// Stays while it is being edited, so clearing it doesn't move the focus onto
// the next locale's field.
const focusedKey = ref<string | null>(null);
const hasDefault = computed<boolean>(
  () =>
    !props.perGroup &&
    (defaultHasText() || focusedKey.value === DEFAULT_LOCALE_KEY),
);

const shownKeys = computed<string[]>(() => [
  ...(hasDefault.value ? [DEFAULT_LOCALE_KEY] : []),
  ...(addsLocales.value ? addedLocales.shownLocales.value : keys.value),
]);

const missingKeys = computed<string[]>(() =>
  addsLocales.value ? addedLocales.missingLocales.value : [],
);

function canRemove(locale: string): boolean {
  return addsLocales.value && addedLocales.canRemove(locale);
}

function addLocale(locale: string) {
  addedLocales.add(locale);
  if (canAutoTranslate(locale)) {
    void autoTranslateInto(locale);
  }
}

// In translated mode the per-locale flag stands in for the field icon, so the
// parent's `before` slot is dropped to avoid doubling up glyphs on every row.
// `prepend` and `append` are dropped too — they're composed alongside the locale
// marker and the auto-translate button in the template instead of being
// forwarded verbatim, so they can't clobber either.
const translatedSlots = computed<Partial<ForwardedFieldSlots>>(() => {
  const rest: Partial<ForwardedFieldSlots> = { ...slots };
  delete rest.before;
  delete rest.prepend;
  delete rest.append;
  return rest;
});

// Localized country/language name for the locale marker tooltip; falls back to
// the uppercased code when the name is unknown.
const languageName = useLanguageName();
function localeName(value: string): string {
  if (isDefaultKey(value)) {
    return t('defaultName');
  }

  if (props.countries) {
    const key = `country.${value.toLowerCase()}`;
    return te(key) ? tGlobal(key) : value.toUpperCase();
  }

  return languageName(value);
}

// The flag + code prepend is visual only, so screen readers can't tell one
// locale's field from another via the visible `label` alone — override the
// accessible name per input instead of cluttering the visible label.
function fieldAriaLabel(locale: string): string {
  const name = localeName(locale);
  return props.label ? `${props.label} (${name})` : name;
}

function defaultUseTranslations(): boolean {
  if (model.value == null) {
    return !props.defaultUntranslated;
  }

  return isTranslated(model.value);
}

// Translated once a key other than the untranslated text is set.
function isTranslated(value: ModelValueType): value is Translations {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return props.perGroup || Object.keys(value).some((key) => !isDefaultKey(key));
}

function defaultValue(): string | number {
  const current = model.value;
  if (current == null) {
    return '';
  }

  if (typeof current !== 'object') {
    return current;
  }

  // A single locale edits one value; the untranslated text wins over it.
  const single = props.perGroup ? undefined : current[DEFAULT_LOCALE_KEY];
  const locale = keys.value.length === 1 ? keys.value[0] : undefined;

  return (
    single ??
    (locale !== undefined ? current[locale] : undefined) ??
    Object.values(current)[0] ??
    ''
  );
}

function defaultTranslations(): Translations {
  return typeof model.value === 'object' && model.value
    ? { ...model.value }
    : {};
}

// What the single input stores: a translatable keeps even a lone text in a
// record, and is none at all without text — an empty record would read as set.
function singleModelValue(single: string | number): ModelValueType {
  if (props.perGroup) {
    return single;
  }

  return hasContent(single) ? { [DEFAULT_LOCALE_KEY]: single } : null;
}

const lastEmittedValue = ref<ModelValueType>();
watch(
  [translations, value, useTranslations],
  () => {
    const v =
      useTranslations.value && enabled.value
        ? translatedModelValue()
        : singleModelValue(value.value);

    if (!sameValue(v, lastEmittedValue.value)) {
      lastEmittedValue.value = v;

      model.value = v;
    }
  },
  { deep: true },
);

// A cleared untranslated text is dropped rather than kept empty: an empty
// catch-all would let the other locales pass as written.
function translatedModelValue(): Translations {
  const result = { ...translations.value };
  if (!props.perGroup && !hasContent(result[DEFAULT_LOCALE_KEY])) {
    delete result[DEFAULT_LOCALE_KEY];
  }
  return result;
}

function sameValue(a: ModelValueType, b: ModelValueType): boolean {
  if (typeof a !== 'object' || a === null) {
    return a === b;
  }

  return JSON.stringify(a) === JSON.stringify(b);
}

// With languages added one at a time, clearing one removes its field too.
function clearTranslation(locale: string) {
  if (locale in translations.value) {
    delete translations.value[locale];
  }
  addedLocales.remove(locale);
}

// Bumped on every run, so a superseded one can neither write its stale result
// into fields the newer run now owns nor clear its loading state.
let fillToken = 0;
const autoTranslatingTo = ref<string[]>([]);
const autoTranslating = computed<boolean>(
  () => autoTranslatingTo.value.length > 0,
);

const userLocale = computed<string>(() => locale.value.split('-')[0]!);

function hasContent(value: string | number | undefined): boolean {
  return value != null && value !== '';
}

// True while this locale's field is being filled by an in-flight request — it
// is about to be overwritten, so it's locked (and shown as loading).
function isAutoTranslating(locale: string): boolean {
  return autoTranslatingTo.value.includes(locale);
}

// The field an empty locale pulls its text from: the user's own locale when it
// carries content, otherwise the first filled locale in prop order.
// The untranslated text is the last resort, its language unknown.
function translationSource(targetLocale: string): string | undefined {
  const candidates = keys.value.filter(
    (l) => l !== targetLocale && hasContent(translations.value[l]),
  );

  return (
    candidates.find((l) => languageOf(l) === userLocale.value) ??
    candidates[0] ??
    (defaultHasText() ? DEFAULT_LOCALE_KEY : undefined)
  );
}

// The action fills its own field, so it only makes sense on an empty one that
// has some other locale to translate from.
function canAutoTranslate(locale: string): boolean {
  return (
    !isDefaultKey(locale) &&
    translationAvailable.value &&
    !hasContent(translations.value[locale]) &&
    translationSource(locale) !== undefined
  );
}

async function autoTranslateInto(targetLocale: string) {
  const sourceLocale = translationSource(targetLocale);
  if (!sourceLocale || autoTranslating.value) {
    return;
  }

  // Two countries sharing a language (`gb`, `us`) need no provider round-trip.
  const sourceLanguage = languageOf(sourceLocale);
  if (sourceLanguage && sourceLanguage === languageOf(targetLocale)) {
    translations.value[targetLocale] = translations.value[sourceLocale]!;
    return;
  }

  await fillTranslations(
    String(translations.value[sourceLocale]),
    [targetLocale],
    sourceLocale,
  );
}

async function fillTranslations(
  text: string,
  targetLocales: string[],
  // Omitted when the language the text is written in isn't known — the
  // provider detects it instead of being told a wrong one.
  sourceLocale?: string,
) {
  const token = ++fillToken;
  autoTranslatingTo.value = targetLocales;
  try {
    const results = await translationStore.translate(
      text,
      [
        ...new Set(
          targetLocales
            .map(languageOf)
            .filter((language) => language !== undefined),
        ),
      ],
      sourceLocale && languageOf(sourceLocale),
    );

    if (token !== fillToken) {
      return;
    }

    // A missing/null entry means just that locale failed within the batch;
    // leave its field untouched. A failed request has been reported and
    // rejected before this point.
    targetLocales.forEach((targetLocale) => {
      const language = languageOf(targetLocale);
      const translated = language ? results[language] : undefined;
      if (translated == null) {
        return;
      }

      if (!modifiers.number) {
        translations.value[targetLocale] = translated;
        return;
      }

      // Translated text is rarely a number, and a NaN would wipe the field.
      const parsed = Number(translated);
      if (!Number.isNaN(parsed)) {
        translations.value[targetLocale] = parsed;
      }
    });
  } finally {
    if (token === fillToken) {
      autoTranslatingTo.value = [];
    }
  }
}

// Runs synchronously (rather than on Vue's default deferred flush) so the
// seeded/preserved value below lands before the emit watcher above reads
// `value`/`translations` for this same tick — otherwise it emits the
// pre-switch (stale, often empty) data first, and the `model.value` mirror
// watch further down then re-derives internal state from that stale emit,
// clobbering what this watcher just set.
watch(
  useTranslations,
  (isEnabled, wasEnabled) => {
    if (isEnabled === wasEnabled) {
      return;
    }

    const matchedLocale = keys.value.find(
      (l) => languageOf(l) === userLocale.value,
    );

    if (isEnabled) {
      // Turning translations on: fan the single value out over every locale
      // instead of waiting for the user to fill them one by one — the common
      // case is "I typed one value, now flip the toggle".
      if (!hasContent(value.value)) {
        return;
      }

      // A translatable keeps the text as the catch-all for every locale left
      // without its own.
      if (!props.perGroup) {
        translations.value[DEFAULT_LOCALE_KEY] = value.value;
      }

      // Park the typed text in the user's own locale first, so it stays
      // visible if translation is unavailable or the request fails.
      const seedLocale = matchedLocale ?? keys.value[0];
      const seedLocaleWasEmpty =
        !!seedLocale && !hasContent(translations.value[seedLocale]);
      if (seedLocale && seedLocaleWasEmpty) {
        translations.value[seedLocale] = value.value;
      }

      // Languages are added one at a time, each translated as it is added;
      // filling all of them here would list every one again.
      if (translationAvailable.value && !addsLocales.value) {
        // The text isn't necessarily written in the user's own locale, so the
        // freshly seeded field is translated too and the source language is
        // detected rather than assumed. Locales the user already filled are
        // left alone — including the seed locale, whose own wording would
        // otherwise be round-tripped through the provider and overwritten.
        const targetLocales = keys.value.filter((l) =>
          l === seedLocale
            ? seedLocaleWasEmpty
            : !hasContent(translations.value[l]),
        );

        if (targetLocales.length > 0) {
          void fillTranslations(String(value.value), targetLocales);
        }
      }

      return;
    }

    // Turning translations off: without this, the group's data would be
    // silently discarded in favor of the (likely still empty) single value.
    const sourceLocale = defaultHasText()
      ? DEFAULT_LOCALE_KEY
      : matchedLocale && matchedLocale in translations.value
        ? matchedLocale
        : keys.value.find((l) => l in translations.value);

    if (sourceLocale) {
      value.value = translations.value[sourceLocale]!;
    }
  },
  { flush: 'sync' },
);

watch(
  () => model.value,
  (newValue) => {
    if (sameValue(newValue, lastEmittedValue.value)) {
      return;
    }

    if (newValue == null) {
      value.value = '';
      translations.value = {};
    } else if (isTranslated(newValue)) {
      translations.value = { ...newValue };
      useTranslations.value = true;
    } else {
      value.value = defaultValue();
      useTranslations.value = false;
    }
  },
);
</script>

<i18n lang="yaml" locale="en">
autoTranslate: 'Translate from another language'
removeLocale: 'Remove {language}'
defaultCode: 'ALL'
defaultName: 'All languages'
</i18n>

<i18n lang="yaml" locale="de">
autoTranslate: 'Aus einer anderen Sprache übersetzen'
removeLocale: '{language} entfernen'
defaultCode: 'ALLE'
defaultName: 'Alle Sprachen'
</i18n>

<i18n lang="yaml" locale="fr">
autoTranslate: 'Traduire depuis une autre langue'
removeLocale: 'Retirer : {language}'
defaultCode: 'TOUS'
defaultName: 'Toutes les langues'
</i18n>

<i18n lang="yaml" locale="pl">
autoTranslate: 'Przetłumacz z innego języka'
removeLocale: 'Usuń: {language}'
defaultCode: 'WSZ.'
defaultName: 'Wszystkie języki'
</i18n>

<i18n lang="yaml" locale="cs">
autoTranslate: 'Přeložit z jiného jazyka'
removeLocale: 'Odebrat: {language}'
defaultCode: 'VŠE'
defaultName: 'Všechny jazyky'
</i18n>

<style scoped>
.layer1,
.layer2 {
  grid-column: 1;
  grid-row: 1;
}

/* Group the per-locale fields into one unit with a subtle MD3 outline rule. */
.translation-group {
  gap: 8px;
  padding-left: 12px;
  border-left: 2px solid var(--md3-outline-variant);
}

/* The field icon sits once to the left of the whole locale group. Match
   Quasar's field marginal font-size so the icon isn't shrunk to base text size
   once rendered outside the q-field context. */
.translation-before {
  padding-right: 12px;
  font-size: 24px;
  color: var(--md3-on-surface-variant);
}

/* Per-locale marker: flag + uppercase code, with the full name in a tooltip. */
.locale-marker {
  gap: 6px;
  cursor: default;
}

.locale-code {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--md3-on-surface-variant);
}

/* Per-locale auto-translate trigger, styled like a marginal field icon. */
.translate-action {
  color: var(--md3-on-surface-variant);
}

/* Center the toggle against the whole group, matching the field icon on the
   left — it governs all locales, so it reads as a group-level control. */
.actions {
  justify-content: center;
}

/* MD3 fade-through: the outgoing layer fades out quickly while the incoming
   layer fades in and lifts. Both layers share one grid cell, so they
   cross-fade without absolute positioning. */
.translation-fade-enter-active {
  transition:
    opacity 0.21s cubic-bezier(0.2, 0, 0, 1),
    transform 0.21s cubic-bezier(0.2, 0, 0, 1);
  transition-delay: 0.09s;
}

.translation-fade-leave-active {
  transition: opacity 0.09s cubic-bezier(0.3, 0, 1, 1);
}

.translation-fade-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.translation-fade-leave-to {
  opacity: 0;
}
</style>
