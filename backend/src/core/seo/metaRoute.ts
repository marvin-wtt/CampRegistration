import type { Request, RequestHandler } from 'express';
import { pageShellContext, type PageMeta } from '#core/seo/pageMeta';
import { renderShell } from '#core/seo/shell';
import { spaIndexPath } from '#utils/paths';
import logger from '#core/logger';
import config from '#config/index';

type MaybePromise<T> = T | Promise<T>;

/**
 * What a page's `<head>` should say, or `null` for "not mine".
 *
 * ⚠️ Must not depend on who is asking. The rendered page is cached publicly and
 * shared between viewers, so a resolver that reads the session — permissions,
 * roles, cookies — can hand one viewer's page to the next. Decide from the
 * resource alone, and return `null` when it may not be shown anonymously.
 */
export type PageMetaResolver = (req: Request) => MaybePromise<PageMeta | null>;

/**
 * Serves the SPA shell with its `<head>` rendered for one page, so a link
 * pasted into WhatsApp, Slack or Signal previews the page rather than the
 * product name. Crawlers never run the SPA, which is why this happens here.
 *
 * Every way of not producing a page — the resolver declines, there is no build,
 * the template does not render, something throws — continues to the next
 * handler, which serves the shell with the default head. A preview is
 * therefore never wrong, only ever absent, and a path that the SPA owns keeps
 * working.
 */
export function metaRoute(
  resolve: PageMetaResolver,
  indexPath: string = spaIndexPath(),
): RequestHandler {
  return async (req, res, next) => {
    try {
      const meta = await resolve(req);
      if (meta === null) {
        next();
        return;
      }

      // The deployment's name, never anything of the page's: what the SPA
      // reads back from the shell renames its whole UI, not just this card.
      const html = await renderShell(
        pageShellContext(meta, config.appName),
        indexPath,
      );
      if (html === null) {
        next();
        return;
      }

      res
        .type('html')
        // Shareable, but revalidated (a cheap 304 via the ETag) on every use:
        // this is the SPA's entry document, and a copy that outlives a deploy
        // names bundles the deploy removed — the page then fails to boot.
        .set('Cache-Control', 'public, no-cache')
        .set('Vary', 'Accept-Language')
        .send(html);
    } catch (error) {
      // Nothing above is expected to throw. Degrade to the plain shell rather
      // than error the page, but say so — a preview that silently stops
      // working has no other symptom.
      logger.warn(
        `Failed to render page meta for ${req.originalUrl}: ${String(error)}`,
      );

      next();
    }
  };
}
