import { defineBoot } from '#q-app';
import { createI18n } from 'vue-i18n';
import { Quasar } from 'quasar';

import { messages, datetimeFormats, numberFormats } from '@/i18n';
import { setApiLocale } from '@/services/api';
import { appLocaleFor } from '@/utils/appLocale';
import { appName, i18nLiteral } from '@/utils/appName';
import { watch } from 'vue';

export default defineBoot(({ app }) => {
  const i18n = createI18n({
    legacy: false,
    locale: appLocaleFor(Quasar.lang.getLocale()),
    fallbackLocale: 'en-US',
    globalInjection: true,
    messages,
    datetimeFormats,
    numberFormats,
    fallbackWarn: true,
    missingWarn: true,
  });

  // `app_name` is the deployment's, not a translation: every locale gets the
  // one the server named, which `t('app_name')` and `@:app_name` then pick up.
  // Escaped, because vue-i18n compiles it as message syntax.
  const name = i18nLiteral(appName());
  for (const locale of i18n.global.availableLocales) {
    i18n.global.mergeLocaleMessage(locale, { app_name: name });
  }

  // Set i18n instance on app
  app.use(i18n);

  setApiLocale(i18n.global.locale.value);
  watch(i18n.global.locale, setApiLocale);
});
