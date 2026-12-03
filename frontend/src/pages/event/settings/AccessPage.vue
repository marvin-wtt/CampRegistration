<template>
  <page-state-handler
    padding
    :error
    :loading
    class="row justify-center"
  >
    <div
      class="access-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      >
        <template #actions>
          <m-btn
            :label="quasar.screen.gt.xs ? t('action.roles') : undefined"
            :aria-label="t('action.roles')"
            :round="quasar.screen.xs"
            icon="info_outline"
            text
            primary
            no-caps
            @click="showPermissionsDialog"
          />
          <m-btn
            v-if="can('event.managers.create')"
            :label="t('action.add')"
            icon="person_add"
            primary
            no-caps
            @click="showAddDialog"
          />
        </template>
      </page-header>

      <!-- Members / pending invitations -->
      <settings-section
        v-for="section in sections"
        :key="section.key"
        :icon="section.icon"
        :title="t('section.' + section.key)"
      >
        <template #aside>
          <q-chip
            dense
            square
            color="surface-container-highest"
            text-color="on-surface-variant"
            class="q-ma-none"
            :label="section.managers.length"
          />
        </template>

        <q-list class="member-list">
          <q-item
            v-for="manager in section.managers"
            :key="manager.id"
            class="member-row bg-surface-container rounded-lg"
          >
            <q-item-section avatar>
              <q-avatar
                size="40px"
                font-size="14px"
                class="text-weight-medium"
                :color="ROLE_COLORS[manager.role].color"
                :text-color="ROLE_COLORS[manager.role].textColor"
              >
                <q-icon
                  v-if="section.key === 'invitations'"
                  name="mail_outline"
                  size="20px"
                />
                <template v-else>
                  {{ initials(manager) }}
                </template>
              </q-avatar>
            </q-item-section>

            <q-item-section>
              <q-item-label class="member-name text-weight-medium">
                <span class="ellipsis">
                  {{ manager.name ?? manager.email }}
                </span>
                <q-chip
                  v-if="userEmail === manager.email"
                  dense
                  square
                  color="surface-container-highest"
                  text-color="on-surface-variant"
                  class="q-ma-none"
                  :label="t('you')"
                />
              </q-item-label>
              <q-item-label
                v-if="manager.name"
                caption
                class="ellipsis"
              >
                {{ manager.email }}
              </q-item-label>
            </q-item-section>

            <q-item-section
              side
              class="member-meta"
            >
              <q-chip
                v-if="isExpired(manager)"
                dense
                square
                icon="schedule"
                color="warning-container"
                text-color="on-warning-container"
                class="q-ma-none"
                :label="t('expiry.expired')"
              />
              <span
                v-else-if="manager.expiresAt"
                class="member-expiry text-caption text-on-surface-variant"
              >
                <q-icon
                  name="schedule"
                  size="14px"
                />
                {{
                  t('expiry.until', {
                    date: d(manager.expiresAt, 'dateTime'),
                  })
                }}
              </span>
              <q-chip
                dense
                square
                class="q-ma-none"
                :color="ROLE_COLORS[manager.role].color"
                :text-color="ROLE_COLORS[manager.role].textColor"
                :label="t('role.' + manager.role.toLowerCase())"
              />
            </q-item-section>

            <q-item-section
              v-if="canManage(manager) || canLeave(manager)"
              side
            >
              <m-btn
                :aria-label="t('action.menu')"
                icon="more_vert"
                text
                round
                size="sm"
                color="on-surface-variant"
                allow-color
              >
                <q-menu>
                  <q-list style="min-width: 180px">
                    <q-item
                      v-if="canManage(manager) && can('event.managers.edit')"
                      clickable
                      v-close-popup
                      @click="showEditDialog(manager)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="edit"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{ t('action.edit') }}
                      </q-item-section>
                    </q-item>
                    <q-item
                      v-if="canManage(manager) && can('event.managers.delete')"
                      clickable
                      v-close-popup
                      class="text-error"
                      @click="showDeleteDialog(manager)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="delete"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{ t('action.delete') }}
                      </q-item-section>
                    </q-item>
                    <q-item
                      v-if="canLeave(manager)"
                      clickable
                      v-close-popup
                      class="text-error"
                      @click="showLeaveDialog(manager)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="logout"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{ t('action.leave') }}
                      </q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </m-btn>
            </q-item-section>
          </q-item>
        </q-list>
      </settings-section>

      <!-- Empty state -->
      <q-card
        v-if="rows.length === 0"
        flat
        class="bg-surface-container-low rounded-xl"
      >
        <q-card-section class="column items-center text-center q-pa-xl">
          <q-avatar
            size="56px"
            color="secondary-container"
            text-color="on-secondary-container"
            icon="group_add"
          />
          <div class="text-subtitle1 text-weight-medium q-mt-md">
            {{ t('empty.title') }}
          </div>
          <div class="text-body2 text-on-surface-variant q-mt-xs">
            {{ t('empty.message') }}
          </div>
          <m-btn
            v-if="can('event.managers.create')"
            :label="t('action.add')"
            icon="person_add"
            primary
            no-caps
            class="q-mt-md"
            @click="showAddDialog"
          />
        </q-card-section>
      </q-card>

      <!-- Access held outside this list, so it is not read as exhaustive. -->
      <settings-section
        v-if="organizationName"
        icon="apartment"
        :title="t('organization.title', { organization: organizationName })"
        :summary="t('organization.message')"
      >
        <template #actions>
          <m-btn
            :label="t('action.roles')"
            icon="info_outline"
            text
            primary
            no-caps
            @click="showPermissionsDialog"
          />
        </template>
      </settings-section>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { initials as nameInitials } from '@/utils/initials';
import PageHeader from '@/components/common/PageHeader.vue';
import SettingsSection from '@/components/common/SettingsSection.vue';
import { useI18n } from 'vue-i18n';
import { useEventManagerStore } from '@/stores/event-manager-store';
import { computed } from 'vue';
import {
  EVENT_MANAGER_ROLES,
  type EventManager,
  type EventManagerCreateData,
  type EventManagerRole,
  type EventManagerUpdateData,
} from '@camp-registration/common/entities';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import { type QSelectOption, useQuasar } from 'quasar';
import SafeDeleteDialog from '@/components/common/dialogs/SafeDeleteDialog.vue';
import EventManagerCreateDialog from '@/components/event/settings/access/EventManagerCreateDialog.vue';
import { useAssignedEventsStore } from '@/stores/assigned-events-store';
import { useEventDetailsStore } from '@/stores/event-details-store';
import EventManagerUpdateDialog from '@/components/event/settings/access/EventManagerUpdateDialog.vue';
import RolePermissionsDialog from '@/components/event/settings/access/RolePermissionsDialog.vue';
import { usePermissions } from '@/composables/permissions';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import { useRouter } from 'vue-router';
import { useProfileStore } from '@/stores/profile-store';
import { useObjectTranslation } from '@/composables/objectTranslation';

const quasar = useQuasar();
const { t, d } = useI18n();
const { to } = useObjectTranslation();
const eventManagerStore = useEventManagerStore();
const assignedEventsStore = useAssignedEventsStore();
const eventDetailsStore = useEventDetailsStore();
const profileStore = useProfileStore();
const { can } = usePermissions();
const router = useRouter();

void Promise.allSettled([
  eventManagerStore.fetchData(),
  eventDetailsStore.fetchData(),
]);

const error = computed<string | null>(() => {
  return eventManagerStore.error ?? eventDetailsStore.error;
});

const loading = computed<boolean>(() => {
  return eventManagerStore.isLoading || eventDetailsStore.isLoading;
});

const userEmail = computed<string | undefined>(() => {
  return profileStore.user?.email;
});

const rows = computed<EventManager[]>(() => {
  return eventManagerStore.data ?? [];
});

const organizationName = computed<string | undefined>(() => {
  return eventDetailsStore.data?.organizationName;
});

interface AccessSection {
  key: 'members' | 'invitations';
  icon: string;
  managers: EventManager[];
}

const sections = computed<AccessSection[]>(() => {
  const pending = (manager: EventManager) =>
    manager.status.toUpperCase() === 'PENDING';

  return [
    {
      key: 'members' as const,
      icon: 'group',
      managers: sortManagers(rows.value.filter((m) => !pending(m))),
    },
    {
      key: 'invitations' as const,
      icon: 'forward_to_inbox',
      managers: sortManagers(rows.value.filter(pending)),
    },
  ].filter((section) => section.managers.length > 0);
});

const roleOrder = [
  'director',
  'coordinator',
  'treasurer',
  'counselor',
  'viewer',
];

function sortManagers(managers: EventManager[]): EventManager[] {
  const rank = (manager: EventManager): number => {
    const index = roleOrder.indexOf(manager.role.toLowerCase());
    return index === -1 ? roleOrder.length : index;
  };

  return [...managers].sort((a, b) => {
    return (
      rank(a) - rank(b) || (a.name ?? a.email).localeCompare(b.name ?? b.email)
    );
  });
}

// Avatar and role chip share the role's MD3 container colour.
const ROLE_COLORS: Record<
  EventManagerRole,
  { color: string; textColor: string }
> = {
  DIRECTOR: { color: 'primary-container', textColor: 'on-primary-container' },
  COORDINATOR: {
    color: 'secondary-container',
    textColor: 'on-secondary-container',
  },
  TREASURER: {
    color: 'secondary-container',
    textColor: 'on-secondary-container',
  },
  COUNSELOR: {
    color: 'tertiary-container',
    textColor: 'on-tertiary-container',
  },
  VIEWER: {
    color: 'surface-container-highest',
    textColor: 'on-surface-variant',
  },
};

function initials(manager: EventManager): string {
  return nameInitials(manager.name ?? manager.email);
}

function isExpired(manager: EventManager): boolean {
  return manager.expiresAt != null && new Date(manager.expiresAt) < new Date();
}

function canManage(manager: EventManager): boolean {
  return (
    userEmail.value !== manager.email &&
    (can('event.managers.edit') || can('event.managers.delete'))
  );
}

function isSoleDirector(manager: EventManager): boolean {
  if (manager.role !== 'DIRECTOR' || manager.expiresAt != null) {
    return false;
  }

  return (
    rows.value.filter((m) => m.role === 'DIRECTOR' && m.expiresAt === null)
      .length <= 1
  );
}

function canLeave(manager: EventManager): boolean {
  return userEmail.value === manager.email && !isSoleDirector(manager);
}

// The caption says what each role sees of registrations, health data included
// (docs/privacy.md, 6); the permissions dialog has the full matrix.
function getRoleOptions(): QSelectOption<EventManagerRole>[] {
  return EVENT_MANAGER_ROLES.map((role) => ({
    label: t('role.' + role.toLocaleLowerCase()),
    caption: t('roleCaption.' + role.toLocaleLowerCase()),
    value: role,
  }));
}

function showPermissionsDialog() {
  quasar.dialog({ component: RolePermissionsDialog });
}

function showAddDialog() {
  quasar
    .dialog({
      component: EventManagerCreateDialog,
      componentProps: {
        eventEndAt: eventDetailsStore.data?.endAt,
        roles: getRoleOptions(),
      },
    })
    .onOk((data: EventManagerCreateData) => {
      void eventManagerStore.createData(data);
    });
}

function showEditDialog(manager: EventManager) {
  quasar
    .dialog({
      component: EventManagerUpdateDialog,
      componentProps: {
        manager,
        eventEndAt: eventDetailsStore.data?.endAt,
        roles: getRoleOptions(),
      },
    })
    .onOk((payload: EventManagerUpdateData) => {
      void eventManagerStore.updateData(manager.id, payload);
    });
}

function showDeleteDialog(manager: EventManager) {
  quasar
    .dialog({
      component: SafeDeleteDialog,
      componentProps: {
        title: t('dialog.delete.title'),
        message: t('dialog.delete.message'),
        label: t('dialog.delete.label'),
        value: manager.email,
      },
    })
    .onOk(() => {
      void eventManagerStore.deleteData(manager.id);
    });
}

function showLeaveDialog(manager: EventManager) {
  // Leaving is confirmed with the event's name, so it's clear which one.
  const eventName = to(eventDetailsStore.data?.name);

  quasar
    .dialog({
      component: SafeDeleteDialog,
      componentProps: {
        title: t('dialog.leave.title'),
        message: t('dialog.leave.message', { event: eventName }),
        label: t('dialog.leave.label'),
        value: eventName,
      },
    })
    .onOk(() => {
      void leaveEvent(manager);
    });
}

async function leaveEvent(manager: EventManager) {
  await eventManagerStore.deleteData(manager.id);
  await assignedEventsStore.reload();
  await router.push({ name: 'management.events' });
}
</script>

<style scoped>
.access-shell {
  max-width: 960px;
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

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

.member-expiry {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  white-space: nowrap;
}

/* On phones the chips drop to a second line, aligned with the text column. */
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

<i18n lang="yaml" locale="en">
title: 'Manage access'
subtitle: 'Control who can access this event and which role they have.'

action:
  add: 'Add'
  delete: 'Remove'
  edit: 'Edit'
  leave: 'Leave event'
  menu: 'Actions'
  roles: 'Role permissions'

section:
  members: 'Members'
  invitations: 'Pending invitations'

organization:
  title: 'Administrators of {organization} also have partial access'
  message: 'Administrators of the owning organization can view and edit the event settings and see this list, without appearing here. They cannot see registrations, participants or their personal data.'

dialog:
  delete:
    title: 'Revoke access'
    message: 'Do you really want to revoke access for this user?'
    label: 'Email'
  leave:
    title: 'Leave event'
    message: 'Do you really want to leave {event}? You will lose access.'
    label: 'Name'

expiry:
  until: 'Until {date}'
  expired: 'Expired'

empty:
  title: 'No one has access yet'
  message: 'Invite team members to manage this event together.'

you: 'You'

role:
  coordinator: 'Coordinator'
  treasurer: 'Treasurer'
  counselor: 'Counselor'
  director: 'Director'
  viewer: 'Viewer'
roleCaption:
  director: 'Full access, including all registration data and health details'
  coordinator: 'Manages participants, rooms and program; can edit all registration data, health details included'
  counselor: 'Sees all registration data, health details included, and can add registrations'
  viewer: 'Read-only, but sees all registration data, health details included'
  treasurer: 'Finances only; no access to registrations'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Zugriff verwalten'
subtitle: 'Lege fest, wer auf diese Veranstaltung zugreifen kann und welche Rolle die Person hat.'

action:
  add: 'Hinzufügen'
  delete: 'Entfernen'
  edit: 'Bearbeiten'
  leave: 'Veranstaltung verlassen'
  menu: 'Aktionen'
  roles: 'Rollenberechtigungen'

section:
  members: 'Mitglieder'
  invitations: 'Ausstehende Einladungen'

organization:
  title: 'Administratoren von {organization} haben ebenfalls eingeschränkten Zugriff'
  message: 'Administratoren der besitzenden Organisation können die Veranstaltungseinstellungen einsehen und bearbeiten sowie diese Liste sehen, ohne hier aufgeführt zu sein. Anmeldungen, Teilnehmer und deren personenbezogene Daten können sie nicht einsehen.'

dialog:
  delete:
    title: 'Zugriff entziehen'
    message: 'Möchtest du den Zugriff dieses Nutzers wirklich entziehen?'
    label: 'E-Mail'
  leave:
    title: 'Veranstaltung verlassen'
    message: 'Möchtest du {event} wirklich verlassen? Du verlierst dadurch den Zugriff.'
    label: 'Name'

expiry:
  until: 'Bis {date}'
  expired: 'Abgelaufen'

empty:
  title: 'Noch niemand hat Zugriff'
  message: 'Lade Teammitglieder ein, um diese Veranstaltung gemeinsam zu verwalten.'

you: 'Du'

role:
  coordinator: 'Koordination'
  treasurer: 'Kasse'
  counselor: 'Betreuung'
  director: 'Leitung'
  viewer: 'Lesezugriff'
roleCaption:
  director: 'Voller Zugriff, auch auf alle Anmeldedaten und Gesundheitsangaben'
  coordinator: 'Verwaltet Teilnehmende, Zimmer und Programm; kann alle Anmeldedaten bearbeiten, auch Gesundheitsangaben'
  counselor: 'Sieht alle Anmeldedaten, auch Gesundheitsangaben, und kann Anmeldungen hinzufügen'
  viewer: 'Nur lesen, sieht aber alle Anmeldedaten, auch Gesundheitsangaben'
  treasurer: 'Nur Finanzen; kein Zugriff auf Anmeldungen'
</i18n>

<i18n lang="yaml" locale="fr">
title: "Gérer l'accès"
subtitle: 'Contrôlez qui peut accéder à cet événement et quel rôle chaque personne possède.'

action:
  add: 'Ajouter'
  delete: 'Supprimer'
  edit: 'Modifier'
  leave: "Quitter l'événement"

  menu: 'Actions'
  roles: 'Permissions par rôle'

section:
  members: 'Membres'
  invitations: 'Invitations en attente'

organization:
  title: 'Les administrateurs de {organization} ont également un accès partiel'
  message: "Les administrateurs de l'organisation propriétaire peuvent consulter et modifier les paramètres de l'événement et voir cette liste, sans y figurer. Ils ne peuvent pas consulter les inscriptions, les participants ni leurs données personnelles."

dialog:
  delete:
    title: "Révoquer l'accès"
    message: "Voulez-vous vraiment révoquer l'accès de cet utilisateur ?"
    label: 'E-mail'
  leave:
    title: "Quitter l'événement"
    message: "Voulez-vous vraiment quitter {event} ? Vous perdrez l'accès."
    label: 'Nom'

expiry:
  until: "Jusqu'au {date}"
  expired: 'Expiré'

empty:
  title: "Personne n'a encore accès"
  message: "Invitez des membres de l'équipe pour gérer cet événement ensemble."

you: 'Vous'

role:
  coordinator: 'Coordination'
  treasurer: 'Trésorerie'
  counselor: 'Encadrement'
  director: 'Direction'
  viewer: 'Lecture seule'
roleCaption:
  director: 'Accès complet, y compris à toutes les données d’inscription et aux informations de santé'
  coordinator: 'Gère les participants, les chambres et le programme ; peut modifier toutes les données d’inscription, y compris de santé'
  counselor: 'Voit toutes les données d’inscription, y compris de santé, et peut ajouter des inscriptions'
  viewer: 'Lecture seule, mais voit toutes les données d’inscription, y compris de santé'
  treasurer: 'Finances uniquement ; aucun accès aux inscriptions'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Zarządzaj dostępem'
subtitle: 'Kontroluj, kto ma dostęp do tego wydarzenia i jaką pełni rolę.'

action:
  add: 'Dodaj'
  delete: 'Usuń'
  edit: 'Edytuj'
  leave: 'Opuść wydarzenie'
  menu: 'Akcje'
  roles: 'Uprawnienia ról'

section:
  members: 'Członkowie'
  invitations: 'Oczekujące zaproszenia'

organization:
  title: 'Administratorzy organizacji {organization} również mają częściowy dostęp'
  message: 'Administratorzy organizacji będącej właścicielem mogą przeglądać i edytować ustawienia wydarzenia oraz widzieć tę listę, nie będąc na niej wymienieni. Nie mogą przeglądać rejestracji, uczestników ani ich danych osobowych.'

dialog:
  delete:
    title: 'Cofnij dostęp'
    message: 'Czy na pewno chcesz cofnąć dostęp temu użytkownikowi?'
    label: 'E-mail'
  leave:
    title: 'Opuść wydarzenie'
    message: 'Czy na pewno chcesz opuścić wydarzenie {event}? Stracisz do niego dostęp.'
    label: 'Nazwa'

expiry:
  until: 'Do {date}'
  expired: 'Wygasł'

empty:
  title: 'Nikt nie ma jeszcze dostępu'
  message: 'Zaproś członków zespołu, aby wspólnie zarządzać tym wydarzeniem.'

you: 'Ty'

role:
  coordinator: 'Koordynacja'
  treasurer: 'Skarbnik'
  counselor: 'Opieka'
  director: 'Kierownictwo'
  viewer: 'Podgląd'
roleCaption:
  director: 'Pełny dostęp, także do wszystkich danych zgłoszeń i informacji o zdrowiu'
  coordinator: 'Zarządza uczestnikami, pokojami i programem; może edytować wszystkie dane zgłoszeń, także o zdrowiu'
  counselor: 'Widzi wszystkie dane zgłoszeń, także o zdrowiu, i może dodawać zgłoszenia'
  viewer: 'Tylko odczyt, ale widzi wszystkie dane zgłoszeń, także o zdrowiu'
  treasurer: 'Tylko finanse; brak dostępu do zgłoszeń'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Správa přístupu'
subtitle: 'Určete, kdo má k této akci přístup a jakou má roli.'

action:
  add: 'Přidat'
  delete: 'Odstranit'
  edit: 'Upravit'
  leave: 'Opustit akci'
  menu: 'Akce'
  roles: 'Oprávnění rolí'

section:
  members: 'Členové'
  invitations: 'Čekající pozvánky'

organization:
  title: 'Částečný přístup mají také správci organizace {organization}'
  message: 'Správci vlastnící organizace mohou zobrazit a upravovat nastavení akce a vidět tento seznam, aniž by zde byli uvedeni. Nemohou zobrazit registrace, účastníky ani jejich osobní údaje.'

dialog:
  delete:
    title: 'Odebrat přístup'
    message: 'Opravdu chcete odebrat přístup tomuto uživateli?'
    label: 'E-mail'
  leave:
    title: 'Opustit akci'
    message: 'Opravdu chcete opustit akci {event}? Ztratíte k ní přístup.'
    label: 'Název'

expiry:
  until: 'Do {date}'
  expired: 'Vypršelo'

empty:
  title: 'Zatím nikdo nemá přístup'
  message: 'Pozvěte členy týmu a spravujte tuto akci společně.'

you: 'Vy'

role:
  coordinator: 'Koordinace'
  treasurer: 'Pokladna'
  counselor: 'Dozor'
  director: 'Vedení'
  viewer: 'Jen čtení'
roleCaption:
  director: 'Plný přístup, včetně všech registračních údajů a zdravotních informací'
  coordinator: 'Spravuje účastníky, pokoje a program; může upravovat všechny registrační údaje, i zdravotní'
  counselor: 'Vidí všechny registrační údaje, i zdravotní, a může přidávat registrace'
  viewer: 'Jen čtení, ale vidí všechny registrační údaje, i zdravotní'
  treasurer: 'Jen finance; bez přístupu k registracím'
</i18n>
