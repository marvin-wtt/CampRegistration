<template>
  <q-layout
    view="hHh Lpr lFf"
    @scroll="onScroll"
  >
    <!-- Top bar: mobile only. Desktop uses either the rail or floating controls. -->
    <q-header
      v-if="showTopBar"
      class="app-top-bar"
      :class="{ 'app-top-bar--scrolled': scrolled }"
    >
      <m-toolbar>
        <m-btn
          v-if="showDrawer"
          icon="menu"
          square
          round
          text
          @click="toggleDrawer"
        />
        <!-- Without a drawer there is nothing to open, and a layout that fills
             the navigation slot puts the switcher in this toolbar — so a back
             arrow beside it would be a second, weaker way to move. -->
        <m-btn
          v-else-if="!slots.navigation"
          :aria-label="t('back')"
          icon="arrow_back"
          :to="backRoute"
          square
          round
          text
        />
        <!-- Placeholder so the switcher keeps the same position whether or not
             this route has a drawer to open. Same button, so same geometry. -->
        <m-btn
          v-else
          class="invisible"
          icon="menu"
          aria-hidden="true"
          tabindex="-1"
          disable
          square
          round
          text
        />

        <div class="col app-top-bar__lead">
          <slot
            name="toolbar"
            :drawer="showDrawer"
          >
            <q-toolbar-title>
              {{ title }}
            </q-toolbar-title>
          </slot>
        </div>

        <admin-access-button
          v-if="adminAccess"
          :subject="adminAccess"
        />
        <profile-menu />
      </m-toolbar>
    </q-header>

    <q-drawer
      v-if="showDrawer"
      v-model="drawer"
      :breakpoint="599.99"
      mini
      :width="300"
      :mini-width="96"
      :bordered="quasar.screen.gt.xs"
      show-if-above
      class="column no-wrap"
    >
      <!-- Modal header (mobile): the same toolbar geometry as the top bar, so
           the close button sits exactly where the menu button was. -->
      <m-toolbar
        v-if="quasar.screen.lt.sm"
        class="drawer-header"
      >
        <m-btn
          :aria-label="t('closeNavigation')"
          icon="menu_open"
          square
          round
          text
          @click="drawer = false"
        />
        <q-toolbar-title class="drawer-header__title">
          {{ title }}
        </q-toolbar-title>
      </m-toolbar>

      <!-- Rail header: back to the app (desktop only — mobile uses the top bar) -->
      <div
        v-if="quasar.screen.gt.xs"
        class="rail-header row justify-center"
      >
        <slot name="navigation">
          <m-btn
            :aria-label="t('back')"
            icon="arrow_back"
            :to="backRoute"
            round
            text
          >
            <q-tooltip
              anchor="center right"
              self="center left"
            >
              {{ t('back') }}
            </q-tooltip>
          </m-btn>
        </slot>
      </div>

      <q-separator
        v-if="quasar.screen.gt.xs"
        class="col-auto"
        inset
      />

      <!-- Only the destinations scroll, so the switcher and the profile stay
           put however many items an event shows. -->
      <q-list
        v-if="navigationItems"
        class="q-list--rail rail-list"
      >
        <template v-if="loading">
          <navigation-item-skeleton
            v-for="(item, i) in navigationItems"
            :key="item.name"
            :label="item.label"
            :separated="item.separated"
            :first="i === 0"
          />
        </template>
        <template v-else>
          <navigation-item
            v-for="(item, i) in navigationItems"
            :key="item.name"
            v-bind="item"
            :first="i === 0"
          />
        </template>
      </q-list>

      <q-space />

      <!-- Rail footer: profile (desktop only — mobile uses the top bar) -->
      <div
        v-if="quasar.screen.gt.xs"
        class="rail-footer column items-center q-gutter-y-sm"
      >
        <admin-access-button
          v-if="adminAccess"
          :subject="adminAccess"
        />
        <profile-menu />
      </div>
    </q-drawer>

    <!-- Index pages have no sub-navigation, so on large screens they use
         floating controls instead of an empty rail, keeping the switcher and
         the profile in the same spots as every other layout. -->
    <layout-floating-controls
      v-if="showFloatingControls"
      :back-to="backRoute"
      :admin-access="adminAccess"
    >
      <template
        v-if="slots.navigation"
        #navigation
      >
        <slot name="navigation" />
      </template>
    </layout-floating-controls>

    <q-page-container
      :class="{ 'q-page-container--floating-controls': showFloatingControls }"
    >
      <not-found-state
        v-if="notFound"
        :scope="notFound"
      />
      <!-- Held while the subject is looked up, so a missing one never offers access. -->
      <q-page
        v-else-if="adminAccess && accessRequired && subjectLoading"
        class="flex flex-center"
      >
        <q-spinner
          color="primary"
          size="48px"
        />
      </q-page>
      <admin-access-required
        v-else-if="adminAccess && accessRequired"
        :subject="adminAccess"
      />
      <router-view
        v-else
        v-slot="{ Component }"
      >
        <transition name="fade">
          <!-- Remounts the page when administrator access starts or ends. -->
          <slot
            :component="Component"
            :access-key="accessKey"
          >
            <component
              :is="Component"
              :key="accessKey"
            />
          </slot>
        </transition>
      </router-view>
    </q-page-container>
  </q-layout>
</template>

<script lang="ts" setup>
import { computed, ref, useSlots, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import NavigationItem from '@/components/NavigationItem.vue';
import ProfileMenu from '@/components/common/ProfileMenu.vue';
import { useRoute, type RouteLocationRaw, useRouter } from 'vue-router';
import { useMeta, useQuasar } from 'quasar';
import type { NavigationItemProps } from '@/components/NavigationItemProps.ts';
import { MToolbar } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eToolbar';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import NavigationItemSkeleton from '@/components/NavigationItemSkeleton.vue';
import LayoutFloatingControls from '@/components/layout/LayoutFloatingControls.vue';
import AdminAccessButton from '@/components/administration/access/AdminAccessButton.vue';
import AdminAccessRequired from '@/components/administration/access/AdminAccessRequired.vue';
import NotFoundState from '@/components/common/NotFoundState.vue';
import type { PermissionScope } from '@camp-registration/common/permissions';
import {
  type AdminAccessSubject,
  useAdminAccess,
} from '@/composables/adminAccess';

const quasar = useQuasar();
const route = useRoute();
const router = useRouter();
const slots = useSlots();
const { t } = useI18n();

const {
  navigationItems,
  backTo,
  loading = false,
  title = '',
  adminAccess,
  notFound,
  subjectLoading = false,
} = defineProps<{
  navigationItems?: NavigationItemProps[];
  /** The event, newsletter or organization an administrator may request access to. */
  adminAccess?: AdminAccessSubject | undefined;
  /** Set when the route names an event, newsletter or organization that doesn't exist. */
  notFound?: PermissionScope | undefined;
  /** Whether that subject is still being looked up. */
  subjectLoading?: boolean;
  backTo?: RouteLocationRaw | undefined;
  title?: string | undefined;
  loading?: boolean;
}>();

const { required: accessRequired, grant: adminGrant } = useAdminAccess(
  () => adminAccess,
);
const accessKey = computed<string>(() => adminGrant.value?.id ?? 'own');

const ADMINISTRATION_ROUTES: Record<AdminAccessSubject['scope'], string> = {
  event: 'administration.events',
  newsletter: 'administration.newsletters',
  organization: 'administration.organizations',
};

// Without an own role there is nothing left to show once access ends, so go
// back to where administrators reach the resource from.
watch(adminGrant, (current, previous) => {
  const ended =
    previous !== undefined &&
    current === undefined &&
    previous.scope === adminAccess?.scope &&
    previous.scopeId === adminAccess.id;

  if (ended && accessRequired.value) {
    void router.replace({ name: ADMINISTRATION_ROUTES[previous.scope] });
  }
});

useMeta(() => {
  return {
    title,
    titleTemplate: (title) => `${title} | ${t('app_name')}`,
  };
});

const showDrawer = computed<boolean>(() => {
  if ('hideDrawer' in route.meta && route.meta.hideDrawer === true) {
    return false;
  }

  // Without sub-sections the rail would be an empty column, so those routes
  // fall back to floating controls — which carry the same switcher.
  return !(!navigationItems || navigationItems.length <= 0);
});

const showFloatingControls = computed<boolean>(() => {
  return !showDrawer.value && quasar.screen.gt.xs;
});

const showTopBar = computed<boolean>(() => {
  return (
    !showFloatingControls.value && (!showDrawer.value || quasar.screen.lt.sm)
  );
});

const drawer = ref<boolean>(false);

// Top app bar elevates once content scrolls beneath it (MD3 small top app bar).
const scrolled = ref<boolean>(false);

function onScroll(info: { position: { top: number } | number }) {
  const top =
    typeof info.position === 'number' ? info.position : info.position.top;
  scrolled.value = top > 0;
}

function toggleDrawer() {
  drawer.value = !drawer.value;
}

function isCurrentRoute(target: RouteLocationRaw) {
  try {
    return (
      router.resolve(target).fullPath === router.currentRoute.value.fullPath
    );
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (_e) {
    return true;
  }
}

const backRoute = computed<RouteLocationRaw>(() => {
  if (backTo && !isCurrentRoute(backTo)) {
    return backTo;
  }

  // Use the event list as first fallback layer
  const fallback = {
    name: 'management.events',
  };

  if (!isCurrentRoute(fallback)) {
    return fallback;
  }

  return '/';
});
</script>

<i18n lang="yaml" locale="en">
closeNavigation: 'Close navigation'
back: 'Back'
</i18n>

<i18n lang="yaml" locale="de">
closeNavigation: 'Navigation schließen'
back: 'Zurück'
</i18n>

<i18n lang="yaml" locale="fr">
closeNavigation: 'Fermer la navigation'
back: 'Retour'
</i18n>

<i18n lang="yaml" locale="pl">
closeNavigation: 'Zamknij nawigację'
back: 'Wstecz'
</i18n>

<i18n lang="yaml" locale="cs">
closeNavigation: 'Zavřít navigaci'
back: 'Zpět'
</i18n>

<style>
/*noinspection CssUnusedSymbol*/
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.1s ease;
}

/*noinspection CssUnusedSymbol*/
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

/* The floating controls are fixed-position, so the page has to reserve their
   width itself: the 16px offset plus the switcher pill, whose caption is
   hidden in this mode. */
.q-page-container--floating-controls {
  padding-left: 56px;
}

/* Lets the switcher take the width the toolbar has left, so a long event name
   gets room and ellipsises there instead of pushing the avatar off-screen. */
.app-top-bar__lead {
  min-width: 0;
}

/* MD3 only applies margin to the left - apply right margin manually */
.q-drawer__content .q-separator--horizontal-inset {
  margin-right: 16px;
}

.q-drawer__content .q-separator {
  background: var(--md3-outline-variant);
}

.drawer-header,
.rail-header,
.rail-footer {
  flex: 0 0 auto;
}

.rail-header,
.rail-footer {
  padding-top: 8px;
  padding-bottom: 8px;
}

/* A scrollbar would take its width from the fixed 96px rail and squeeze the
   items, so it stays hidden; a cut-off item already signals there is more. */
.rail-list {
  flex: 0 1 auto;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
}

.rail-list::-webkit-scrollbar {
  display: none;
}

/* Rail items shrink from 56px towards 48px when the destinations would not
   fit otherwise; past that the list scrolls. The pill, icon and label are
   placed from the item's center rather than its edges, so they stay aligned
   at any height: a 28px pill, a 2px gap and a 16px label form a 46px group
   centered in the item. */
.q-drawer--mini .q-list.q-list--rail.rail-list .q-item {
  flex: 0 1 56px;
  min-height: 48px;
}

.q-drawer--mini .q-list.q-list--rail.rail-list .q-separator {
  flex-shrink: 0;
}

.q-drawer--mini .q-list.q-list--rail.rail-list .q-item--active::before,
.q-drawer--mini
  .q-list.q-list--rail.rail-list
  .q-item.q-router-link--active::before,
.q-drawer--mini .q-list.q-list--rail.rail-list .q-item > .q-focus-helper,
.q-drawer--mini .q-list.q-list--rail.rail-list .q-item .q-ripple {
  top: calc(50% - 23px);
  height: 28px;
}

.q-drawer-container:not(.q-drawer--mini-animate)
  .q-drawer--mini
  .q-list.q-list--rail.rail-list
  .q-item:not(:has(.q-btn)):not(:has(.q-fab))
  .q-item__section--avatar {
  transform: translateY(-9px);
}

.q-drawer-container:not(.q-drawer--mini-animate)
  .q-drawer--mini
  .q-list.q-list--rail.rail-list
  .q-item__section--main {
  bottom: calc(50% - 23px);
}

.drawer-header__title {
  font-size: 1rem;
  font-weight: 500;
  color: var(--md3-on-surface-variant);
}
</style>
