<template>
  <page-state-handler
    padding
    :error
    :loading="isLoading"
    class="row justify-center"
  >
    <div
      class="members-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      >
        <template #actions>
          <m-btn
            :label="quasar.screen.gt.xs ? t('action.roleHelp') : undefined"
            :aria-label="t('action.roleHelp')"
            :round="quasar.screen.xs"
            icon="info_outline"
            text
            primary
            no-caps
            @click="showRoleHelp"
          />
          <m-btn
            v-if="canOrg('organization.members.create')"
            :label="t('action.add')"
            icon="person_add"
            primary
            no-caps
            data-test="organization-member-add"
            @click="showAddDialog"
          />
        </template>
      </page-header>

      <!-- Members / pending invitations -->
      <settings-section
        v-for="section in sections"
        :key="section.key"
        :icon="section.icon"
        :title="t(`section.${section.key}`)"
      >
        <template #aside>
          <q-chip
            dense
            square
            color="surface-container-highest"
            text-color="on-surface-variant"
            class="q-ma-none"
            :label="section.members.length"
          />
        </template>

        <q-list class="member-list">
          <member-row
            v-for="member in section.members"
            :key="member.id"
            :name="member.name"
            :email="member.email"
            :color="roleColors(member.role).color"
            :text-color="roleColors(member.role).textColor"
            :icon="section.key === 'invitations' ? 'mail_outline' : undefined"
            :self-label="member.email === ownEmail ? t('you') : undefined"
          >
            <template #meta>
              <q-chip
                dense
                square
                class="q-ma-none"
                :color="roleColors(member.role).color"
                :text-color="roleColors(member.role).textColor"
                :label="t(`role.${member.role}`)"
              />
            </template>

            <template
              v-if="canManage(member)"
              #actions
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
                      v-if="canOrg('organization.members.edit')"
                      v-close-popup
                      clickable
                      @click="showEditDialog(member)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          name="edit"
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>{{ t('action.edit') }}</q-item-section>
                    </q-item>
                    <q-item
                      v-close-popup
                      clickable
                      class="text-error"
                      @click="confirmRemove(member)"
                    >
                      <q-item-section avatar>
                        <q-icon
                          :name="
                            member.email === ownEmail ? 'logout' : 'delete'
                          "
                          size="sm"
                        />
                      </q-item-section>
                      <q-item-section>
                        {{
                          member.email === ownEmail
                            ? t('action.leave')
                            : t('action.remove')
                        }}
                      </q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </m-btn>
            </template>
          </member-row>
        </q-list>
      </settings-section>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import PageHeader from '@/components/common/PageHeader.vue';
import SettingsSection from '@/components/common/SettingsSection.vue';
import MemberRow from '@/components/common/MemberRow.vue';
import { MBtn } from '@anoyomoose/q2-fresh-paint-md3e/components/Md3eBtn';
import OrganizationMemberDialog from '@/components/organization/OrganizationMemberDialog.vue';
import OrganizationRolePermissionsDialog from '@/components/organization/OrganizationRolePermissionsDialog.vue';
import { useOrganizationMemberStore } from '@/stores/organization-member-store';
import { useOrganizationPermissions } from '@/composables/organizationPermissions';
import { useProfileStore } from '@/stores/profile-store';
import type {
  OrganizationMember,
  OrganizationMemberCreateData,
  OrganizationMemberUpdateData,
} from '@camp-registration/common/entities';

const { t } = useI18n();
const quasar = useQuasar();
const store = useOrganizationMemberStore();
const { data, isLoading, error } = storeToRefs(store);
const { canOrg } = useOrganizationPermissions();
const { user } = storeToRefs(useProfileStore());

const ownEmail = computed(() => user.value?.email);

const roleOrder: Record<string, number> = { ADMIN: 0, MEMBER: 1 };

const sortedMembers = computed<OrganizationMember[]>(() =>
  [...(data.value ?? [])].sort(
    (a, b) =>
      (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9) ||
      (a.name ?? a.email).localeCompare(b.name ?? b.email),
  ),
);

interface MemberSection {
  key: 'members' | 'invitations';
  icon: string;
  members: OrganizationMember[];
}

const sections = computed<MemberSection[]>(() =>
  (
    [
      {
        key: 'members',
        icon: 'group',
        members: sortedMembers.value.filter((m) => m.status !== 'PENDING'),
      },
      {
        key: 'invitations',
        icon: 'forward_to_inbox',
        members: sortedMembers.value.filter((m) => m.status === 'PENDING'),
      },
    ] as const satisfies MemberSection[]
  ).filter((section) => section.members.length > 0),
);

function roleColors(role: string): { color: string; textColor: string } {
  return role === 'ADMIN'
    ? { color: 'primary-container', textColor: 'on-primary-container' }
    : { color: 'surface-container-highest', textColor: 'on-surface-variant' };
}

/** Anyone may leave; changing others needs the delete permission. */
function canManage(member: OrganizationMember): boolean {
  return (
    member.email === ownEmail.value || canOrg('organization.members.delete')
  );
}

function showRoleHelp() {
  quasar.dialog({ component: OrganizationRolePermissionsDialog });
}

function showAddDialog() {
  quasar
    .dialog({ component: OrganizationMemberDialog })
    .onOk((payload: OrganizationMemberCreateData) => {
      void store.createData(payload);
    });
}

function showEditDialog(member: OrganizationMember) {
  quasar
    .dialog({
      component: OrganizationMemberDialog,
      componentProps: { member },
    })
    .onOk((payload: OrganizationMemberUpdateData) => {
      void store.updateData(member.id, payload);
    });
}

function confirmRemove(member: OrganizationMember) {
  const leaving = member.email === ownEmail.value;

  quasar
    .dialog({
      title: leaving ? t('confirm.leave.title') : t('confirm.remove.title'),
      message: leaving
        ? t('confirm.leave.message')
        : t('confirm.remove.message', { name: member.name ?? member.email }),
      cancel: {
        color: 'primary',
        outline: true,
      },
      ok: {
        label: leaving ? t('action.leave') : t('action.remove'),
        color: 'error',
      },
      persistent: true,
    })
    .onOk(() => {
      void store.deleteData(member.id);
    });
}

void store.fetchData();
</script>

<style scoped>
.members-shell {
  max-width: 960px;
}

.member-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Members'
subtitle: 'Who manages this organization with you, and with which role.'
section:
  members: 'Members'
  invitations: 'Pending invitations'
you: 'You'
role:
  ADMIN: 'Admin'
  MEMBER: 'Member'
action:
  add: 'Add member'
  edit: 'Change role'
  remove: 'Remove'
  leave: 'Leave organization'
  roleHelp: 'What can each role do?'
  menu: 'Actions'
confirm:
  remove:
    title: 'Remove member'
    message: 'Remove {name} from this organization?'
  leave:
    title: 'Leave organization'
    message: 'You will lose access to this organization.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Mitglieder'
subtitle: 'Wer diese Organisation mit dir verwaltet und mit welcher Rolle.'
section:
  members: 'Mitglieder'
  invitations: 'Ausstehende Einladungen'
you: 'Du'
role:
  ADMIN: 'Admin'
  MEMBER: 'Mitglied'
action:
  add: 'Mitglied hinzufügen'
  edit: 'Rolle ändern'
  remove: 'Entfernen'
  leave: 'Organisation verlassen'
  roleHelp: 'Was darf welche Rolle?'
  menu: 'Aktionen'
confirm:
  remove:
    title: 'Mitglied entfernen'
    message: '{name} aus dieser Organisation entfernen?'
  leave:
    title: 'Organisation verlassen'
    message: 'Du verlierst den Zugriff auf diese Organisation.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Membres'
subtitle: 'Qui gère cette organisation avec toi, et avec quel rôle.'
section:
  members: 'Membres'
  invitations: 'Invitations en attente'
you: 'Toi'
role:
  ADMIN: 'Admin'
  MEMBER: 'Membre'
action:
  add: 'Ajouter un membre'
  edit: 'Changer le rôle'
  remove: 'Retirer'
  leave: "Quitter l'organisation"
  roleHelp: 'Que peut faire chaque rôle ?'
  menu: 'Actions'
confirm:
  remove:
    title: 'Retirer le membre'
    message: 'Retirer {name} de cette organisation ?'
  leave:
    title: "Quitter l'organisation"
    message: "Tu perdras l'accès à cette organisation."
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Członkowie'
subtitle: 'Kto zarządza z Tobą tą organizacją i w jakiej roli.'
section:
  members: 'Członkowie'
  invitations: 'Oczekujące zaproszenia'
you: 'Ty'
role:
  ADMIN: 'Administrator'
  MEMBER: 'Członek'
action:
  add: 'Dodaj członka'
  edit: 'Zmień rolę'
  remove: 'Usuń'
  leave: 'Opuść organizację'
  roleHelp: 'Co może każda rola?'
  menu: 'Akcje'
confirm:
  remove:
    title: 'Usuń członka'
    message: 'Usunąć {name} z tej organizacji?'
  leave:
    title: 'Opuść organizację'
    message: 'Stracisz dostęp do tej organizacji.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Členové'
subtitle: 'Kdo s tebou spravuje tuto organizaci a v jaké roli.'
section:
  members: 'Členové'
  invitations: 'Čekající pozvánky'
you: 'Ty'
role:
  ADMIN: 'Správce'
  MEMBER: 'Člen'
action:
  add: 'Přidat člena'
  edit: 'Změnit roli'
  remove: 'Odebrat'
  leave: 'Opustit organizaci'
  roleHelp: 'Co může která role?'
  menu: 'Akce'
confirm:
  remove:
    title: 'Odebrat člena'
    message: 'Odebrat {name} z této organizace?'
  leave:
    title: 'Opustit organizaci'
    message: 'Ztratíš přístup k této organizaci.'
</i18n>
