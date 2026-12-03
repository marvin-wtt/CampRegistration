import { webRoutes } from '@camp-registration/common/routes';
import { createRouter } from '#core/router/router';
import type { AppRouter } from '#core/base/AppModule';
import { metaRoute } from '#core/seo/metaRoute';
import { eventPubliclyVisible } from '#app/event/event.guard';
import { EventResource } from '#app/event/event.resource';
import { buildProgramPublicPageMeta } from './program-public.meta.js';

/**
 * The link preview for an event's public program page.
 *
 * Mirrors `event-meta.routes.ts` exactly: visibility comes from
 * `eventPubliclyVisible` (never inlined here — narrow it there and both
 * routes narrow together), and the response must not depend on who is
 * asking, only on the event and the stored `program-public.enabled` flag —
 * both public facts already, safe to share across viewers/caches.
 */
export function createProgramPublicMetaRouter(indexPath?: string): AppRouter {
  const router = createRouter();

  router.get(
    webRoutes['event.program'],
    metaRoute(async (req) => {
      const event = req.model('event');
      if (event === undefined) {
        return null;
      }

      if ((await eventPubliclyVisible(req)) !== true) {
        return null;
      }

      return buildProgramPublicPageMeta(
        new EventResource(event).transform(),
        req.preferredLocale(),
      );
    }, indexPath),
  );

  return router;
}
