<template>
  <q-layout view="hHh Lpr fff">
    <!--
      Floating brand + controls instead of a full-width app bar.
      Desktop: two detached corner pills. Mobile: merged into a single bar
      (the wrapper becomes the pill, the children drop their own surfaces).
    -->
    <header class="event-header fixed-top">
      <div class="event-header__inner row items-center no-wrap justify-between">
        <nav class="event-nav row items-center no-wrap">
          <q-btn
            v-if="showBackToEvents"
            :to="{ name: 'events' }"
            class="event-back"
            icon="arrow_back"
            round
            unelevated
            :aria-label="t('back_to_events')"
          >
            <q-tooltip>{{ t('back_to_events') }}</q-tooltip>
          </q-btn>
          <router-link
            to="/"
            class="event-brand row items-center no-wrap"
            :aria-label="t('app_name')"
          >
            <img
              :src="logo"
              alt=""
              class="event-brand__logo"
              data-test="app-brand-logo"
            />
            <span
              class="event-brand__name brand-name q-ml-sm"
              data-test="app-brand-name"
            >
              {{ t('app_name') }}
            </span>
          </router-link>
        </nav>

        <m-toolbar
          floating
          class="event-toolbar"
        >
          <!-- Page-specific controls, teleported in (the event page's group). -->
          <div
            id="event-header-actions"
            class="event-header-actions"
          />
          <locale-switch
            flat
            round
            dense
          />
          <profile-menu
            hide-language
            dense
          />
        </m-toolbar>
      </div>
    </header>

    <q-page-container class="event-page-container">
      <router-view v-slot="{ Component }">
        <transition name="fade">
          <component :is="Component" />
        </transition>
      </router-view>
    </q-page-container>

    <q-footer class="event-footer bg-surface-container text-on-surface-variant">
      <nav
        class="row items-center justify-center q-gutter-x-md q-py-sm q-px-md text-caption"
        :aria-label="t('footer.label')"
      >
        <span>© {{ year }} {{ t('app_name') }}</span>
        <router-link
          class="event-footer__link"
          :to="{ name: 'imprint' }"
        >
          {{ t('footer.imprint') }}
        </router-link>
        <router-link
          class="event-footer__link"
          :to="{ name: 'privacy-policy' }"
        >
          {{ t('footer.privacy_policy') }}
        </router-link>
        <router-link
          class="event-footer__link"
          :to="{ name: 'contact' }"
        >
          {{ t('footer.contact') }}
        </router-link>
      </nav>
    </q-footer>
  </q-layout>
</template>

<script lang="ts" setup>
import LocaleSwitch from '@/components/common/localization/LocaleSwitch.vue';
import { useI18n } from 'vue-i18n';
import { useMeta, useQuasar } from 'quasar';
import symbolLight from '@/assets/brand/symbol-light.svg';
import symbolDark from '@/assets/brand/symbol-dark.svg';
import ProfileMenu from '@/components/common/ProfileMenu.vue';
import { storeToRefs } from 'pinia';
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useAuthStore } from '@/stores/auth-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import { MToolbar } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eToolbar';

const { t } = useI18n();
const { to } = useObjectTranslation();
const route = useRoute();
const authStore = useAuthStore();
const eventDetailStore = useEventDetailsStore();
const { data: event } = storeToRefs(eventDetailStore);

const quasar = useQuasar();

// The symbol is drawn in fixed brand colors, one variant per surface tone.
const logo = computed<string>(() =>
  quasar.dark.isActive ? symbolDark : symbolLight,
);

const year = new Date().getFullYear();

const showBackToEvents = computed<boolean>(() => route.name === 'event');

onMounted(async () => {
  await Promise.allSettled([authStore.init()]);
});

useMeta(() => {
  return {
    title: event.value ? to(event.value.name) : t('events'),
    titleTemplate: (title) => `${title} | ${t('app_name')}`,
  };
});
</script>

<style scoped>
.event-header {
  /*
   * One size for every pill (back, brand, toolbar) and one for the controls in
   * them: MD3's 40px icon button inside a 48px touch target. The page's 4rem
   * top clearance below is the 1rem padding plus the pill.
   */
  --event-pill-size: 48px;
  --event-control-size: 40px;

  z-index: 2000;
  padding: 1rem;
  /* Let clicks pass through the empty strip between the two pills */
  pointer-events: none;
}

.event-header__inner {
  gap: 0.5rem;
}

.event-nav {
  gap: 0.5rem;
  min-width: 0;
  pointer-events: auto;
}

.event-toolbar {
  flex-shrink: 0;
  pointer-events: auto;
}

/* Teleported controls space like the toolbar's own children */
.event-header-actions {
  display: contents;
}

/* The header padding owns the outer spacing, not the floating toolbar. */
.event-toolbar.q-toolbar--floating {
  margin: 0;
  min-height: var(--event-pill-size);
  padding: 0 4px;
  gap: 4px;
}

/* Every control, the teleported group chip included, at one height. */
.event-toolbar :deep(.q-btn) {
  min-height: var(--event-control-size);
  min-width: var(--event-control-size);
}

.event-brand {
  min-width: 0;
  height: var(--event-pill-size);
  padding: 4px 0.75rem 4px 4px;
  border-radius: 1.5rem;
  text-decoration: none;
  color: var(--md3-on-surface);
  background: var(--md3-surface-container);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.18),
    0 1px 3px 1px rgba(0, 0, 0, 0.12);
}

.event-back {
  width: var(--event-pill-size);
  height: var(--event-pill-size);
  color: var(--md3-on-surface);
  background: var(--md3-surface-container);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.18),
    0 1px 3px 1px rgba(0, 0, 0, 0.12);
}

.event-brand__logo {
  height: var(--event-control-size);
  width: auto;
  flex-shrink: 0;
}

/*
 * Smaller than the standalone wordmark: here the event is the subject and the
 * app only the host. A long APP_NAME truncates instead of crowding the controls.
 */
.event-brand__name {
  font-size: 20px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/*
 * Page content would otherwise slide under the floating brand/controls — even on
 * wide viewports the content columns leave less side margin than the pills are
 * wide. Reserve clearance on the page itself so the (full-bleed) background
 * colour still fills behind the pills without a seam.
 */
.event-page-container :deep(.q-page) {
  padding-top: 4rem;
}

/*
 * When the survey renders an advanced header, let its coloured background bleed
 * all the way to the top behind the floating controls instead of leaving a
 * page-coloured strip above it. The toolbar clearance moves from the page onto
 * the header itself, so the header content (title/logo) still clears the pills.
 */
.event-page-container :deep(.q-page:has(.sv-header)) {
  padding-top: 0;
}

.event-page-container :deep(.sv-header) {
  padding-top: 4rem;
}

/* Mobile: merge brand and controls into a single floating app bar */
@media (max-width: 599.98px) {
  .event-header {
    padding: 0.5rem 0.75rem;
  }

  /* The merged bar is the pill; everything in it is a control. */
  .event-header__inner {
    pointer-events: auto;
    min-height: var(--event-pill-size);
    background: var(--md3-surface-container);
    border-radius: 999px;
    padding: 4px 0.5rem 4px 4px;
    box-shadow:
      0 1px 2px rgba(0, 0, 0, 0.18),
      0 1px 3px 1px rgba(0, 0, 0, 0.12);
  }

  .event-nav {
    gap: 0;
  }

  .event-brand,
  .event-back {
    background: transparent;
    box-shadow: none;
  }

  .event-back {
    width: var(--event-control-size);
    height: var(--event-control-size);
  }

  .event-brand {
    height: var(--event-control-size);
    padding: 0 0.5rem 0 0;
  }

  .event-brand__name {
    font-size: 18px;
  }

  .event-toolbar.q-toolbar--floating {
    background: transparent;
    box-shadow: none;
    min-height: 0;
    padding: 0;
  }
}

.event-footer__link {
  color: inherit;
  text-decoration: none;
}

.event-footer__link:hover,
.event-footer__link:focus-visible {
  text-decoration: underline;
}
</style>

<style>
/* width */
::-webkit-scrollbar {
  width: 0.5rem;
  height: 0.5rem;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.1s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* Scrollbar */
/* Track */
::-webkit-scrollbar-track {
  box-shadow: inset 0 0 0.125rem grey;
  border-radius: 0.25rem;
}

/* Handle */
::-webkit-scrollbar-thumb {
  background: #656565;
  border-radius: 0.25rem;
}

/* Handle on hover */
::-webkit-scrollbar-thumb:hover {
  background: #4b4b4b;
}

::-webkit-scrollbar-corner {
}
</style>

<i18n lang="yaml" locale="en">
events: 'Events'
back_to_events: 'Back to all events'
footer:
  label: 'Footer navigation'
  imprint: 'Imprint'
  privacy_policy: 'Privacy Policy'
  contact: 'Contact'
</i18n>

<i18n lang="yaml" locale="de">
events: 'Veranstaltungen'
back_to_events: 'Zurück zu allen Veranstaltungen'
footer:
  label: 'Fußzeilennavigation'
  imprint: 'Impressum'
  privacy_policy: 'Datenschutzerklärung'
  contact: 'Kontakt'
</i18n>

<i18n lang="yaml" locale="fr">
events: 'Événements'
back_to_events: 'Retour à tous les événements'
footer:
  label: 'Navigation de pied de page'
  imprint: 'Mentions légales'
  privacy_policy: 'Politique de confidentialité'
  contact: 'Contact'
</i18n>

<i18n lang="yaml" locale="pl">
events: 'Wydarzenia'
back_to_events: 'Powrót do wszystkich wydarzeń'
footer:
  label: 'Nawigacja w stopce'
  imprint: 'Nota prawna'
  privacy_policy: 'Polityka prywatności'
  contact: 'Kontakt'
</i18n>

<i18n lang="yaml" locale="cs">
events: 'Akce'
back_to_events: 'Zpět na všechny akce'
footer:
  label: 'Navigace v zápatí'
  imprint: 'Tiráž'
  privacy_policy: 'Zásady ochrany osobních údajů'
  contact: 'Kontakt'
</i18n>
