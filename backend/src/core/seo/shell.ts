import fs from 'node:fs/promises';
import { escapeHtml } from '#core/seo/pageMeta';
import { spaIndexPath } from '#utils/paths';

/**
 * The built SPA shell, and the one rewrite every copy of it gets: the
 * deployment's own `APP_NAME`.
 *
 * The frontend is built once — into the Docker image — so a name it bakes in at
 * build time cannot follow the runtime configuration. Instead the server writes
 * the name into the document and the SPA reads it back from
 * `<meta name="application-name">` (`frontend/src/utils/appName.ts`).
 */

const cache = new Map<string, { mtimeMs: number; html: string }>();

/**
 * The built HTML document, re-read whenever it changes on disk.
 *
 * The `stat` is what makes a dev rebuild of the frontend show up without
 * restarting the API; in a container the file cannot change at all, so the read
 * happens once. A reverse proxy cannot stand in for this — it caches responses,
 * not our own build artefact.
 */
export async function loadShell(
  indexPath: string = spaIndexPath(),
): Promise<string | null> {
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    const { mtimeMs } = await fs.stat(indexPath);
    const cached = cache.get(indexPath);
    if (cached?.mtimeMs === mtimeMs) {
      return cached.html;
    }

    // eslint-disable-next-line security/detect-non-literal-fs-filename
    const html = await fs.readFile(indexPath, 'utf8');
    cache.set(indexPath, { mtimeMs, html });

    return html;
  } catch {
    // No build to rewrite (dev server, or a broken deploy): fall through.
    return null;
  }
}

const TITLE_PATTERN = /<title>[\s\S]*?<\/title>/iu;
const HEAD_END_PATTERN = /<\/head>/iu;
// A built shell is minified, so attribute values may be unquoted.
const APPLICATION_NAME_PATTERN =
  /<meta[^>]*?name\s*=\s*["']?application-name(?=["'\s/>])[^>]*>/giu;

/**
 * Names the shell after the deployment: its `<title>` and the
 * `application-name` meta the SPA reads. A shell without a `<head>` is returned
 * unchanged — the SPA then falls back to its built-in name.
 */
export function injectAppName(template: string, appName: string): string {
  if (!HEAD_END_PATTERN.test(template)) {
    return template;
  }

  const name = escapeHtml(appName);

  // Replacer functions, not strings: `escapeHtml` leaves `$` alone, and a
  // replacement string would expand `$&`/`$'` in the name.
  return template
    .replace(APPLICATION_NAME_PATTERN, '')
    .replace(TITLE_PATTERN, () => `<title>${name}</title>`)
    .replace(
      HEAD_END_PATTERN,
      () => `<meta name="application-name" content="${name}"></head>`,
    );
}
