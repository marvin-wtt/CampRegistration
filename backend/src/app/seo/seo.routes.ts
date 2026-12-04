import { createRouter } from '#core/router/router';
import type { AppRouter } from '#core/base/AppModule';
import { resolve } from '#core/ioc/container';
import { EventService } from '#app/event/event.service';
import { renderSitemap } from '#core/seo/sitemap';
import { NON_INDEXED_PATHS, webRoutes } from '@inscriva/common/routes';
import { generateUrl, generateWebUrl } from '#utils/url';
import { metaRoute } from '#core/seo/metaRoute';
import { buildHomePageMeta } from '#app/seo/home.meta';

/**
 * Served here rather than as static files, because both must name the
 * deployment's own origin. Like the link previews, neither depends on who is
 * asking, so both are cached publicly.
 */
export function createSeoRouter(indexPath?: string): AppRouter {
  const router = createRouter();

  // The landing page's own title and description, so a search snippet or a
  // shared link describes the product rather than repeating its name.
  router.get(
    webRoutes.home,
    metaRoute((req) => buildHomePageMeta(req.preferredLocale()), indexPath),
  );

  router.get('/robots.txt', (_req, res) => {
    const body = [
      'User-agent: *',
      // A block-list, not "Disallow: /" plus exceptions: crawlers must still
      // fetch the SPA's scripts and styles to render the public pages.
      ...NON_INDEXED_PATHS.map((path) => `Disallow: ${path}`),
      '',
      `Sitemap: ${generateUrl('sitemap.xml')}`,
    ];

    res
      .type('text/plain')
      .set('Cache-Control', 'public, max-age=86400')
      .send(`${body.join('\n')}\n`);
  });

  router.get('/sitemap.xml', async (_req, res) => {
    const events = await resolve(EventService).getSitemapEvents();

    const xml = renderSitemap([
      { url: generateWebUrl('home', {}) },
      { url: generateWebUrl('events', {}) },
      ...events.map((event) => ({
        url: generateWebUrl('event', { eventId: event.id }),
        lastModified: event.updatedAt,
      })),
    ]);

    res
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=3600')
      .send(xml);
  });

  return router;
}
