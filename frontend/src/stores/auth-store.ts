import { defineStore } from 'pinia';
import { useAPIService } from '@/services/APIService';
import type {
  AuthTokens,
  Authentication,
  Profile,
} from '@inscriva/common/entities';
import { useRoute, useRouter } from 'vue-router';
import type { RouteLocationRaw } from 'vue-router';
import { useAuthBus } from '@/composables/bus';
import { useFormSubmission } from '@/composables/formSubmission';
import { useAction } from '@/composables/action';
import { useNotifier } from '@/composables/notifier';
import { useI18n } from 'vue-i18n';
import { useProfileStore } from '@/stores/profile-store';
import { createInitialAdmin } from '@/services/SetupService';
import { isCustomAxiosError } from '@/services/AuthService';
import { isRefreshFailureAuthoritative } from '@/services/authRefreshToken';
import { createRetryScheduler } from '@/utils/retryScheduler';
import { computed, readonly, ref } from 'vue';
import { Dialog } from 'quasar';
import TwoFactorSuggestionDialog from '@/components/settings/twoFactor/TwoFactorSuggestionDialog.vue';

const TWO_FACTOR_SUGGESTION_DISMISSED_KEY = 'two-factor-suggestion-dismissed';

// 'unknown' until the first refresh settles, or while the server can't answer.
export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated';
export type RefreshOutcome =
  'authenticated' | 'unauthenticated' | 'unavailable';

type RefreshResult =
  | { outcome: 'authenticated' | 'unauthenticated' }
  | { outcome: 'unavailable'; error: unknown };

export const useAuthStore = defineStore('auth', () => {
  const apiService = useAPIService();
  const router = useRouter();
  const route = useRoute();
  const bus = useAuthBus();
  const profileStore = useProfileStore();
  const { t } = useI18n({ useScope: 'global' });
  // The auth forms show their failures inline; other actions as toasts.
  const form = useFormSubmission();
  const { run } = useAction('auth');
  const notifier = useNotifier('auth');
  const refreshing = ref<boolean>(false);

  const status = ref<AuthStatus>('unknown');

  let partialAuthToken: string | undefined = undefined;

  let accessTokenTimer: ReturnType<typeof setTimeout> | undefined;
  // Independent loops: a cold-start session restoration failure must not
  // cancel a pending proactive-refresh retry, or vice versa.
  const initRetry = createRetryScheduler();
  const backgroundRefreshRetry = createRetryScheduler();

  // Only a confirmed logout blocks navigation; while 'unknown', the layout's
  // init() decides once the session state is known.
  router.beforeEach((to) => {
    if (!to.meta.auth || status.value !== 'unauthenticated') {
      return;
    }

    return buildLoginRoute(to.fullPath);
  });

  // An API request failed with 401 and the refresh confirmed the session is gone
  apiService.setOnUnauthenticated(() => {
    status.value = 'unauthenticated';
    stopRetry();
    stopProactiveRefresh();

    if (route.name === 'login' || route.fullPath.startsWith('/login')) {
      return;
    }

    return redirectToLogin();
  });

  apiService.setOnTokenRefresh(scheduleProactiveRefresh);

  bus.on('login', () => {
    status.value = 'authenticated';
    stopRetry();
  });

  bus.on('logout', () => {
    status.value = 'unauthenticated';
    stopRetry();
    stopProactiveRefresh();
  });

  async function redirectToLogin() {
    return router.push(buildLoginRoute(route.fullPath));
  }

  function buildLoginRoute(origin: string) {
    return {
      name: 'login',
      query: {
        origin: encodeURIComponent(origin),
      },
      replace: false,
    };
  }

  // Clears form state only; the session timers outlive the auth pages
  function reset() {
    form.reset();
  }

  function stopRetry() {
    initRetry.stop();
    backgroundRefreshRetry.stop();
  }

  function stopProactiveRefresh() {
    clearTimeout(accessTokenTimer);
    accessTokenTimer = undefined;
  }

  async function init(forceRefresh = false) {
    if (profileStore.user && !forceRefresh) {
      return;
    }

    const hadProfile = !!profileStore.user;
    const result = await tryRefresh();
    if (result.outcome === 'unavailable') {
      initRetry.schedule(
        () => init(forceRefresh),
        result.error,
        () => notifier.error('refresh'),
      );
      return;
    }

    // tryRefresh() already loaded the profile if it was missing; only a
    // cached copy needs refetching.
    if (result.outcome === 'authenticated' && forceRefresh && hadProfile) {
      await profileStore.fetchProfile();
    }
  }

  async function login(
    email: string,
    password: string,
    remember = false,
  ): Promise<void> {
    return form.submit(async () => {
      try {
        const result = await apiService.login(email, password, remember);

        await handleAuthentication(result);
      } catch (error) {
        const response = apiService.extractPartialAuthResponse(error);
        if (!response) {
          throw error;
        }

        partialAuthToken = response.token;
        if (partialAuthToken === undefined) {
          throw error;
        }

        switch (response.partialAuthType) {
          case 'TOTP_REQUIRED':
            await router.push({
              name: 'verify-otp',
              query: {
                origin: route.query.origin,
                remember: remember ? 'true' : undefined,
              },
            });
            break;
          case 'EMAIL_NOT_VERIFIED':
            await router.push({
              name: 'verify-email',
            });
            break;
          default:
            throw error;
        }
      }
    });
  }

  async function verifyOtp(otp: string) {
    const token = partialAuthToken;
    if (token === undefined) {
      await router.push({
        name: 'login',
        query: route.query,
      });
      return;
    }

    const remember = route.query.remember === 'true';

    await form.submit(async () => {
      if (!otp) {
        throw new Error(t('service.invalidParams'));
      }
      const result = await apiService.verifyOtp(token, otp, remember);

      await handleAuthentication(result);
    });
  }

  async function handleAuthentication(auth: Authentication) {
    bus.emit('login', auth.profile);

    scheduleProactiveRefresh(auth.tokens);

    await continueToOrigin();

    maybeSuggestTwoFactor(auth.profile);
  }

  // The route passed to the login page, or the home route
  async function continueToOrigin() {
    const destination =
      typeof route.query.origin === 'string'
        ? decodeURIComponent(route.query.origin)
        : { name: 'management.events' };

    await router.push(destination);
  }

  function maybeSuggestTwoFactor(profile: Profile) {
    if (profile.twoFactorEnabled) {
      return;
    }

    if (localStorage.getItem(TWO_FACTOR_SUGGESTION_DISMISSED_KEY) === 'true') {
      return;
    }

    Dialog.create({
      component: TwoFactorSuggestionDialog,
    }).onOk((result: { enable: boolean; dontRemind: boolean }) => {
      if (result.dontRemind) {
        localStorage.setItem(TWO_FACTOR_SUGGESTION_DISMISSED_KEY, 'true');
      }

      if (result.enable) {
        void router.push({ name: 'settings.security' });
      }
    });
  }

  async function refreshTokens(): Promise<RefreshOutcome> {
    return (await tryRefresh()).outcome;
  }

  // Only a 400/401 from the refresh endpoint proves the session is gone; a
  // 429, 5xx or network error leaves the status untouched.
  async function tryRefresh(): Promise<RefreshResult> {
    refreshing.value = true;

    try {
      // Deduped in AuthService, so concurrent callers share one request
      await apiService.refreshTokens();
      status.value = 'authenticated';
      stopRetry();

      // Whichever path restored the session, load the profile right away
      // rather than leaving it to whatever timer happens to fire next.
      if (!profileStore.user) {
        await profileStore.fetchProfile();
      }

      return { outcome: 'authenticated' };
    } catch (error) {
      if (!isRefreshFailureAuthoritative(error)) {
        return { outcome: 'unavailable', error };
      }

      status.value = 'unauthenticated';
      stopRetry();
      if (route.meta.auth) {
        await redirectToLogin();
      }

      return { outcome: 'unauthenticated' };
    } finally {
      refreshing.value = false;
    }
  }

  async function refreshInBackground() {
    const result = await tryRefresh();
    if (result.outcome === 'unavailable') {
      backgroundRefreshRetry.schedule(refreshInBackground, result.error, () =>
        notifier.error('refresh'),
      );
    }
  }

  function scheduleProactiveRefresh(tokens: AuthTokens) {
    if (tokens.refresh === undefined) {
      return;
    }

    // Every refresh path lands here, so replace the pending timer
    stopProactiveRefresh();

    const expires = new Date(tokens.access.expires);
    const refreshTime = expires.getTime() - Date.now() - 1000 * 60;
    accessTokenTimer = setTimeout(() => {
      accessTokenTimer = undefined;
      void refreshInBackground();
    }, refreshTime);
  }

  // A failed request rejects and leaves the session (cookies, status,
  // timers) as-is — nothing navigates away as if it had logged out.
  async function logout(destination: RouteLocationRaw = '/'): Promise<void> {
    await run('logout', () => apiService.logout());
    bus.emit('logout');
    await router.push(destination);
  }

  async function register(name: string, email: string, password: string) {
    await form.submit(async () => {
      await apiService.register(name, email, password);

      await router.push({ name: 'login' });
    });
  }

  async function setup(
    token: string,
    name: string,
    email: string,
    password: string,
  ): Promise<'ok' | 'closed'> {
    let outcome: 'ok' | 'closed' = 'ok';

    await form.submit(async () => {
      // The web client is CSRF-protected, and init() (which normally seeds the
      // token) does not run on the setup screen — fetch one explicitly.
      await apiService.requestCsrfToken();

      try {
        const result = await createInitialAdmin(token, name, email, password);

        await handleAuthentication(result);
      } catch (e) {
        // Instance already has an admin: setup is closed. Report it to the
        // caller (the setup page handles the redirect) without surfacing an
        // error message.
        if (isCustomAxiosError(e) && e.response?.status === 403) {
          outcome = 'closed';
          return;
        }
        throw e;
      }
    });

    return outcome;
  }

  async function forgotPassword(email: string) {
    await run('forgot-password', () => apiService.forgotPassword(email), {
      feedback: 'result',
    });
    await router.push({ name: 'login' });
  }

  async function resetPassword(password: string) {
    const email = route.query.email as string | undefined;
    const token = route.query.token as string | undefined;

    await run('reset-password', async () => {
      if (!email || !token) {
        throw new Error(t('service.invalidParams'));
      }
      await apiService.resetPassword(token, email, password);
    });
    await router.push({ name: 'login' });
  }

  async function verifyEmail(token: string) {
    await run('verify-email', () => apiService.verifyEmail(token), {
      feedback: 'result',
    });
  }

  async function sendVerifyEmail() {
    const token = partialAuthToken;
    if (token === undefined) {
      await router.push({
        name: 'login',
        query: route.query,
      });
      return;
    }

    await form.submit(() => apiService.sendEmailVerify(token));
  }

  const isLoading = computed<boolean>(
    () => form.isLoading.value || refreshing.value,
  );

  return {
    error: form.error,
    isLoading,
    status: readonly(status),
    init,
    reset,
    refreshTokens,
    login,
    continueToOrigin,
    logout,
    register,
    setup,
    forgotPassword,
    resetPassword,
    verifyEmail,
    sendVerifyEmail,
    verifyOtp,
  };
});
