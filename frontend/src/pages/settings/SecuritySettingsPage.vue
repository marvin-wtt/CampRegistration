<template>
  <page-state-handler
    padding
    class="row justify-center"
  >
    <div
      class="settings-shell column no-wrap col-12 col-md-11 col-lg-10 q-gutter-y-md"
    >
      <page-header
        :title="t('title')"
        :subtitle="t('subtitle')"
      />

      <settings-section
        icon="password"
        :title="t('section.password.title')"
        :summary="t('section.password.hint')"
      >
        <password-settings-card @save="updateProfile" />
      </settings-section>

      <settings-section
        icon="shield"
        :title="t('section.twoFactor.title')"
        :summary="t('section.twoFactor.hint')"
      >
        <template #aside>
          <q-chip
            dense
            square
            class="q-ma-none"
            :icon="enabled ? 'check_circle' : 'remove_circle_outline'"
            :color="
              enabled ? 'positive-container' : 'surface-container-highest'
            "
            :text-color="
              enabled ? 'on-positive-container' : 'on-surface-variant'
            "
            :label="
              enabled
                ? t('section.twoFactor.statusOn')
                : t('section.twoFactor.statusOff')
            "
          />
        </template>

        <template v-if="enabled">
          <two-factor-disable-card
            :loading
            :error
            @disable="disableTotp"
          />

          <q-separator class="q-my-md" />

          <two-factor-recovery-codes-card
            :codes="recoveryCodes"
            :loading
            :error
            @generate="generateRecoveryCodes"
            @done="clearRecoveryCodes"
          />
        </template>

        <two-factor-enable-card
          v-else-if="!!data?.secret && !!data?.url"
          :url="data.url"
          :secret="data.secret"
          :loading
          :error
          @enable="enableTotp"
        />

        <two-factor-setup-card
          v-else
          :loading
          @setup="onSetup"
        />
      </settings-section>
    </div>
  </page-state-handler>
</template>

<script lang="ts" setup>
import PageHeader from '@/components/common/PageHeader.vue';
import SettingsSection from '@/components/common/SettingsSection.vue';
import PageStateHandler from '@/components/common/PageStateHandler.vue';
import PasswordSettingsCard from '@/components/settings/PasswordSettingsCard.vue';
import { useProfileStore } from '@/stores/profile-store';
import type { ProfileUpdateData } from '@camp-registration/common/entities';
import TwoFactorDisableCard from '@/components/settings/twoFactor/TwoFactorDisableCard.vue';
import { useTotpStore } from '@/stores/totp-store';
import { storeToRefs } from 'pinia';
import TwoFactorEnableCard from '@/components/settings/twoFactor/TwoFactorEnableCard.vue';
import TwoFactorSetupCard from '@/components/settings/twoFactor/TwoFactorSetupCard.vue';
import TwoFactorRecoveryCodesCard from '@/components/settings/twoFactor/TwoFactorRecoveryCodesCard.vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

const profileStore = useProfileStore();
const totpStore = useTotpStore();
const {
  isLoading: loading,
  data,
  error,
  recoveryCodes,
} = storeToRefs(totpStore);

const enabled = computed<boolean>(() => {
  return profileStore.user?.twoFactorEnabled ?? false;
});

function updateProfile(data: ProfileUpdateData) {
  void profileStore.updateProfile(data);
}

function disableTotp(password: string, otp: string) {
  void totpStore.disableTotp(password, otp);
}

function enableTotp(otp: string) {
  void totpStore.enableTotp(otp);
}

function onSetup(password: string) {
  void totpStore.setupTotp(password);
}

function generateRecoveryCodes(password: string, otp: string) {
  void totpStore.generateRecoveryCodes(password, otp);
}

function clearRecoveryCodes() {
  totpStore.clearRecoveryCodes();
}
</script>

<style scoped>
.settings-shell {
  max-width: 960px;
}
</style>

<i18n lang="yaml" locale="en">
title: 'Security'
subtitle: 'Keep your account protected against unauthorised access.'

section:
  password:
    title: 'Password'
    hint: 'Choose a password you do not use anywhere else.'
  twoFactor:
    title: 'Two-factor authentication'
    hint: 'Require a one-time code from your authenticator app in addition to your password.'
    statusOn: 'Enabled'
    statusOff: 'Disabled'
</i18n>

<i18n lang="yaml" locale="de">
title: 'Sicherheit'
subtitle: 'Schütze dein Konto vor unbefugtem Zugriff.'

section:
  password:
    title: 'Passwort'
    hint: 'Wähle ein Passwort, das du nirgendwo sonst verwendest.'
  twoFactor:
    title: 'Zwei-Faktor-Authentifizierung'
    hint: 'Zusätzlich zum Passwort wird ein Einmalcode aus deiner Authentifizierungs-App verlangt.'
    statusOn: 'Aktiviert'
    statusOff: 'Deaktiviert'
</i18n>

<i18n lang="yaml" locale="fr">
title: 'Sécurité'
subtitle: 'Protégez votre compte contre les accès non autorisés.'

section:
  password:
    title: 'Mot de passe'
    hint: 'Choisissez un mot de passe que vous n’utilisez nulle part ailleurs.'
  twoFactor:
    title: 'Authentification à deux facteurs'
    hint: 'Exige un code à usage unique de votre application d’authentification en plus du mot de passe.'
    statusOn: 'Activée'
    statusOff: 'Désactivée'
</i18n>

<i18n lang="yaml" locale="pl">
title: 'Bezpieczeństwo'
subtitle: 'Chroń swoje konto przed nieautoryzowanym dostępem.'

section:
  password:
    title: 'Hasło'
    hint: 'Wybierz hasło, którego nie używasz nigdzie indziej.'
  twoFactor:
    title: 'Uwierzytelnianie dwuskładnikowe'
    hint: 'Oprócz hasła wymagany jest jednorazowy kod z aplikacji uwierzytelniającej.'
    statusOn: 'Włączone'
    statusOff: 'Wyłączone'
</i18n>

<i18n lang="yaml" locale="cs">
title: 'Zabezpečení'
subtitle: 'Chraňte svůj účet před neoprávněným přístupem.'

section:
  password:
    title: 'Heslo'
    hint: 'Zvolte heslo, které nepoužíváte nikde jinde.'
  twoFactor:
    title: 'Dvoufázové ověřování'
    hint: 'Kromě hesla je vyžadován jednorázový kód z vaší ověřovací aplikace.'
    statusOn: 'Zapnuto'
    statusOff: 'Vypnuto'
</i18n>
