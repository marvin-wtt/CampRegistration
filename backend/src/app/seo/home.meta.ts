import type { PageMeta } from '#core/seo/pageMeta';
import { generateWebUrl } from '#utils/url';
import i18n from '#core/i18n/i18n.client';
import config from '#config/index';

/**
 * The head of the landing page, as a search result and a shared link show it.
 *
 * The SPA sets the same title and description (`LandingPage.vue`'s
 * `meta_title`/`meta_description`, under `EventLayout`'s `title | app name`
 * template) — but only once it runs, and neither crawlers' snippets nor link
 * previews wait for that. Keep the two worded alike.
 */
export function buildHomePageMeta(locale: string): PageMeta {
  const language = locale.split('-')[0];
  const appName = config.appName;
  const t = i18n.getFixedT(locale, 'seo', 'home');

  return {
    title: `${t('title')} | ${appName}`,
    siteName: appName,
    description: t('description', { appName }),
    url: generateWebUrl('home', {}),
    locale: language === locale ? language : locale.replace('-', '_'),
  };
}
