<template>
  <page-state-handler
    padding
    :loading
    :error
    class="row justify-center"
  >
    <div
      class="settings-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      />

      <template v-if="user">
        <settings-section
          icon="badge"
          :title="t('section.details.title')"
          :summary="t('section.details.hint')"
        >
          <profile-settings-card
            :profile="user"
            @save="updateProfile"
          />
        </settings-section>

        <settings-section
          icon="email"
          :title="t('section.email.title')"
          :summary="t('section.email.hint')"
        >
          <email-settings-card
            :profile="user"
            @save="updateProfile"
          />
        </settings-section>
      </template>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import SettingsSection from '@/components/common/SettingsSection.vue';
import type { ProfileUpdateData } from '@camp-registration/common/entities';
import { useProfileStore } from '@/stores/profile-store';
import { storeToRefs } from 'pinia';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import ProfileSettingsCard from '@/components/settings/ProfileSettingsCard.vue';
import EmailSettingsCard from '@/components/settings/EmailSettingsCard.vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const profileStore = useProfileStore();
const { user, isLoading: loading, error } = storeToRefs(profileStore);

function updateProfile(data: ProfileUpdateData) {
  void profileStore.updateProfile(data);
}
</script>

<style lang="scss" scoped>
.settings-shell {
  max-width: 960px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Profile'
subtitle: 'How your account appears and how we reach you.'

section:
  details:
    title: 'Personal details'
    hint: 'Your name is shown to other members of events you manage.'
  email:
    title: 'E-mail address'
    hint: 'Used to sign in and to receive notifications. Changing it requires your password.'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Profil'
subtitle: 'Wie dein Konto erscheint und wie wir dich erreichen.'

section:
  details:
    title: 'Persönliche Angaben'
    hint: 'Dein Name wird anderen Mitgliedern der von dir verwalteten Veranstaltungen angezeigt.'
  email:
    title: 'E-Mail-Adresse'
    hint: 'Wird zur Anmeldung und für Benachrichtigungen verwendet. Für eine Änderung ist dein Passwort erforderlich.'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Profil'
subtitle: 'L’apparence de votre compte et la manière dont nous vous contactons.'

section:
  details:
    title: 'Informations personnelles'
    hint: 'Votre nom est visible par les autres membres des événements que vous gérez.'
  email:
    title: 'Adresse e-mail'
    hint: 'Utilisée pour vous connecter et recevoir des notifications. Sa modification nécessite votre mot de passe.'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Profil'
subtitle: 'Jak wygląda Twoje konto i jak możemy się z Tobą skontaktować.'

section:
  details:
    title: 'Dane osobowe'
    hint: 'Twoja nazwa jest widoczna dla innych członków wydarzeń, którymi zarządzasz.'
  email:
    title: 'Adres e-mail'
    hint: 'Służy do logowania i otrzymywania powiadomień. Zmiana wymaga podania hasła.'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Profil'
subtitle: 'Jak vypadá váš účet a jak vás můžeme kontaktovat.'

section:
  details:
    title: 'Osobní údaje'
    hint: 'Vaše jméno se zobrazuje ostatním členům akcí, které spravujete.'
  email:
    title: 'E-mailová adresa'
    hint: 'Slouží k přihlášení a k zasílání oznámení. Změna vyžaduje vaše heslo.'
</i18n>
