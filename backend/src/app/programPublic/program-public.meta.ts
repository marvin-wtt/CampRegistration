import type { Event } from '@camp-registration/common/entities';
import type { PageMeta } from '#core/seo/pageMeta';
import { translate } from '@camp-registration/common/utils';
import { generateWebUrl } from '#utils/url';
import i18n from '#core/i18n/i18n.client';
import config from '#config/index';

const text = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/**
 * The link preview for an event's public program page. A pure function of
 * the event alone — never the `program-public.enabled` setting or the
 * current date — because the platform a link is shared on caches this,
 * sometimes for days: a description that claimed "published" or "today's
 * program" would go stale the moment either changed underneath it.
 */
export function buildProgramPublicPageMeta(
  event: Event,
  locale: string,
): PageMeta {
  const language = locale.split('-')[0];
  const name = text(translate(event.name, locale) ?? '');
  const t = i18n.getFixedT(locale, 'programPublic', 'meta');

  return {
    title: name,
    siteName: config.appName,
    description: t('description', { name }),
    url: generateWebUrl('event.program', { eventId: event.id }),
    locale: language === locale ? language : locale.replace('-', '_'),
    image: event.logo ?? undefined,
    // Always: a camp's day-by-day schedule has no place in search results.
    robots: 'noindex',
  };
}
