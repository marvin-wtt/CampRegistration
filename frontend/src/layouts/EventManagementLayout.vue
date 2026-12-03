<template>
  <general-layout
    :navigation-items="navigationItems"
    :title="title"
    :loading="permissionsLoading"
    :admin-access="adminAccessSubject"
    :not-found="eventMissing ? 'event' : undefined"
    :subject-loading="eventDetailStore.isLoading"
  >
    <template #toolbar>
      <workspace-switcher />
    </template>

    <template #navigation>
      <workspace-switcher rail />
    </template>

    <template #default="{ component, accessKey }">
      <component
        :is="component"
        v-if="routeAllowed"
        :key="`${eventKey}:${accessKey}`"
      />
    </template>
  </general-layout>
</template>

<script lang="ts" setup>
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import WorkspaceSwitcher from '@/components/layout/WorkspaceSwitcher.vue';
import { useEventDetailsStore } from '@/stores/event-details-store';
import { useAssignedEventsStore } from '@/stores/assigned-events-store';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth-store';
import { useProfileStore } from '@/stores/profile-store';
import { useObjectTranslation } from '@/composables/objectTranslation';
import type { NavigationItemProps } from '@/components/NavigationItemProps.ts';
import { useEventRouteAccess, usePermissions } from '@/composables/permissions';
import { useRealtimeStore } from '@/stores/realtime-store';
import GeneralLayout from '@/components/layout/GeneralLayout.vue';
import { EVENT_NAVIGATION_ITEMS } from '@/config/eventNavigationItems';
import { provideNavigationSettings } from '@/composables/eventNavigationSettings';
import {
  type AdminAccessSubject,
  useAdminAccess,
} from '@/composables/adminAccess';

const route = useRoute();
const router = useRouter();
const quasar = useQuasar();
const { t } = useI18n();
const { to } = useObjectTranslation();
const { canAccess } = usePermissions();
const { routePermission, canAccessRoute } = useEventRouteAccess();

const authStore = useAuthStore();
const profileStore = useProfileStore();
const eventDetailStore = useEventDetailsStore();
const assignedEventsStore = useAssignedEventsStore();
const realtimeStore = useRealtimeStore();

void initialize();

async function initialize() {
  await authStore.init();
  realtimeStore.connect();

  if (route.params.eventId) {
    void eventDetailStore.fetchData();
    void assignedEventsStore.fetchData();
  }
}

// Drives the router-view :key — changes only when the active event changes, so
// pages remount (and refetch) on event switch but not on intra-event navigation.
const eventKey = computed<string | undefined>(() => {
  const eventId = route.params.eventId;
  return Array.isArray(eventId) ? eventId[0] : eventId;
});

const adminAccessSubject = computed<AdminAccessSubject | undefined>(() =>
  eventKey.value ? { scope: 'event', id: eventKey.value } : undefined,
);
const { required: adminAccessRequired, grant: adminGrant } =
  useAdminAccess(adminAccessSubject);

// What the event loaded with no longer matches the permissions.
watch(
  () => adminGrant.value?.id,
  () => {
    // Without an own role the layout navigates away instead.
    if (route.params.eventId && !adminAccessRequired.value) {
      void eventDetailStore.reload();
      realtimeStore.reopen();
    }
  },
);

// The store keeps the last event after leaving it, so only an event route
// can be missing one.
const eventMissing = computed<boolean>(
  () => route.params.eventId !== undefined && eventDetailStore.notFound,
);

// A direct link to, or lost access on, a page the event doesn't grant. The
// workspace switcher never lands here. Until the profile and the event load
// the page decides; a missing event shows as such instead.
const routeAllowed = computed<boolean>(
  () =>
    profileStore.user === undefined ||
    eventDetailStore.isLoading ||
    eventMissing.value ||
    canAccess(route.meta.eventPermission) ||
    adminAccessRequired.value,
);

watch(
  routeAllowed,
  (allowed) => {
    const eventId = eventKey.value;
    if (allowed || eventId === undefined) {
      return;
    }

    quasar.notify({ type: 'warning', message: t('no_page_access') });
    void router.replace(
      canAccessRoute('management.event.dashboard')
        ? { name: 'management.event.dashboard', params: { eventId } }
        : { name: 'management.events' },
    );
  },
  { immediate: true },
);

const title = computed<string>(() => {
  return eventName.value ?? t('title');
});

// The store keeps the last event after leaving it, so only an event route
// names it.
const eventName = computed<string | undefined>(() => {
  if (route.params.eventId === undefined) {
    return undefined;
  }
  const name = eventDetailStore.data?.name;

  return name ? to(name) : undefined;
});

const items = computed<NavigationItemProps<'event'>[]>(() =>
  EVENT_NAVIGATION_ITEMS.map((def) => ({
    name: def.name,
    label: t(def.name),
    icon: def.icon,
    permission: routePermission(def.routeName),
    to: { name: def.routeName },
    separated: def.separated,
    hideable: def.hideable,
  })),
);

const { settings: navigationSettings } = provideNavigationSettings();

// Permission checks key off the loaded profile (eventAccess) and the active
// event id. Until both have resolved, `can()` returns false for everything, so
// show skeleton nav items rather than a misleadingly empty rail.
const permissionsLoading = computed<boolean>(() => {
  return (
    profileStore.user === undefined ||
    (route.params.eventId !== undefined && eventDetailStore.data === undefined)
  );
});

// The event sections all address a specific event, so the index has none — it
// falls back to the floating switcher rather than showing links that could not
// resolve without a eventId.
const navigationItems = computed<NavigationItemProps<'event'>[]>(() => {
  if (
    !route.params.eventId ||
    adminAccessRequired.value ||
    eventMissing.value
  ) {
    return [];
  }

  const visible = permissionsLoading.value
    ? items.value
    : filterItems(items.value);

  return visible.filter(
    (item) =>
      !item.hideable || !navigationSettings.hiddenItems.includes(item.name),
  );
});

function filterItems(
  navItems: NavigationItemProps<'event'>[],
): NavigationItemProps<'event'>[] {
  return navItems
    .filter((item) => canAccess(item.permission))
    .map((item) => {
      if ('children' in item && item.children !== undefined) {
        return {
          ...item,
          children: filterItems(item.children),
        };
      }
      return item;
    });
}
</script>

<i18n lang="yaml" locale="en">
contact: 'Contact'
dashboard: 'Dashboard'
participants: 'Participants'
program_planner: 'Program'
room_planner: 'Room Planner'
settings: 'Settings'
statistics: 'Statistics'
tasks: 'Tasks'
chore_planner: 'Duty Roster'
finances: 'Finances'
title: 'Event Management'
no_page_access: "You don't have access to this page for this event."
</i18n>

<i18n lang="yaml" locale="de">
contact: 'Kontakt'
dashboard: 'Dashboard'
participants: 'Teilnehmende'
program_planner: 'Programm'
room_planner: 'Raumplaner'
settings: 'Einstellungen'
statistics: 'Statistiken'
tasks: 'Aufgaben'
chore_planner: 'Dienstplan'
finances: 'Finanzen'
title: 'Veranstaltungsverwaltung'
no_page_access: 'Du hast für diese Veranstaltung keinen Zugriff auf diese Seite.'
</i18n>

<i18n lang="yaml" locale="fr">
contact: 'Contact'
dashboard: 'Dashboard'
participants: 'Participants'
program_planner: 'Programme'
room_planner: 'Aménageur'
settings: 'Paramètres'
statistics: 'Statistiques'
tasks: 'Tâches'
chore_planner: 'Plan des corvées'
finances: 'Finances'
title: "Gestion de l'événement"
no_page_access: "Tu n'as pas accès à cette page pour cet événement."
</i18n>

<i18n lang="yaml" locale="pl">
contact: 'Kontakt'
dashboard: 'Panel główny'
participants: 'Uczestnicy'
program_planner: 'Program'
room_planner: 'Plan pokoi'
settings: 'Ustawienia'
statistics: 'Statystyki'
tasks: 'Zadania'
chore_planner: 'Grafik dyżurów'
finances: 'Finanse'
title: 'Zarządzanie wydarzeniem'
no_page_access: 'Nie masz dostępu do tej strony w tym wydarzeniu.'
</i18n>

<i18n lang="yaml" locale="cs">
contact: 'Kontakt'
dashboard: 'Přehled'
participants: 'Účastníci'
program_planner: 'Program'
room_planner: 'Plán pokojů'
settings: 'Nastavení'
statistics: 'Statistiky'
tasks: 'Úkoly'
chore_planner: 'Rozpis služeb'
finances: 'Finance'
title: 'Správa akce'
no_page_access: 'K této stránce u této akce nemáš přístup.'
</i18n>

<style>
/* width */
::-webkit-scrollbar {
  width: 0.5rem;
  height: 0.5rem;
}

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

/* Hide number input arrows */
/* Chrome, Safari, Edge, Opera */
input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Firefox */
input[type='number'] {
  -moz-appearance: textfield;
}
</style>
