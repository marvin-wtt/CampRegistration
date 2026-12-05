import fs from 'node:fs/promises';
import type { PublicConfig, ShellContext } from '@inscriva/common/shell';
import { compileTemplate } from '#core/mail/templating';
import { spaIndexPath } from '#utils/paths';
import { describeError } from '#utils/errors';
import logger from '#core/logger';
import config from '#config/index';

/**
 * The built SPA shell, rendered per page.
 *
 * `frontend/index.html` is a Handlebars template over `ShellContext`: the
 * frontend is built once — into the Docker image — so what varies by
 * deployment (`APP_NAME`) or by page (link previews) is filled in here, at
 * request time. The dev server renders the same template the same way
 * (`frontend/quasar.config.ts`).
 */

type ShellRenderer = (context: ShellContext) => string;

/** `render` is `null` for a template that failed to compile — logged once. */
const cache = new Map<
  string,
  { mtimeMs: number; render: ShellRenderer | null }
>();

/**
 * The compiled template, re-read whenever the build changes on disk.
 *
 * The `stat` is what makes a dev rebuild of the frontend show up without
 * restarting the API; in a container the file cannot change at all, so the
 * compile happens once. A reverse proxy cannot stand in for this — it caches
 * responses, not our own build artefact.
 */
async function loadShell(indexPath: string): Promise<ShellRenderer | null> {
  let mtimeMs: number;
  try {
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    ({ mtimeMs } = await fs.stat(indexPath));
  } catch {
    // No build (the dev server serves its own shell): nothing to render.
    return null;
  }

  const cached = cache.get(indexPath);
  if (cached?.mtimeMs === mtimeMs) {
    return cached.render;
  }

  // eslint-disable-next-line security/detect-non-literal-fs-filename
  const source = await fs.readFile(indexPath, 'utf8');
  let render: ShellRenderer | null;
  try {
    render = compileTemplate(source, 'html');
    // Handlebars defers part of compiling (unknown helpers) to the first
    // render, and such a failure is the same for every context: find it here,
    // once per build, rather than on — and logged for — every request.
    render(defaultShellContext());
  } catch (error) {
    logger.error(
      `The SPA shell ${indexPath} is not a valid template, serving it unrendered: ${describeError(error)}`,
    );
    render = null;
  }

  cache.set(indexPath, { mtimeMs, render });

  return render;
}

/**
 * The shell rendered for `context`, or `null` when there is nothing to render
 * — no build, or a template that does not compile or render. Callers then fall
 * back to the file as it is: the SPA still boots, it only shows the template's
 * placeholders until it sets its own title.
 */
export async function renderShell(
  context: ShellContext,
  indexPath: string = spaIndexPath(),
): Promise<string | null> {
  const render = await loadShell(indexPath).catch(() => null);
  if (render === null) {
    return null;
  }

  try {
    return render({ ...context, config: JSON.stringify(publicConfig()) });
  } catch (error) {
    logger.error(
      `Failed to render the SPA shell ${indexPath}: ${describeError(error)}`,
    );

    return null;
  }
}

/** The deployment settings the SPA reads from its shell. */
export function publicConfig(): PublicConfig {
  return { surveyJsLicenseKey: config.surveyJsLicenseKey };
}

/** The head of every page without a preview of its own. */
export function defaultShellContext(): ShellContext {
  return { appName: config.appName, title: config.appName };
}
