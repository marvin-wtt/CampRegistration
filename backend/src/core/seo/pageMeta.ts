import type { ShellContext } from '@inscriva/common/shell';

/**
 * What one page's head should say — a link preview.
 *
 * Knows nothing about what a page *is*: a caller hands over finished strings,
 * so no domain object can leak a field into a tag it was never given. The tags
 * themselves are written once, in the shell template (`frontend/index.html`);
 * this only fits the values to them.
 */
export interface PageMeta {
  title: string;
  description?: string;
  url?: string;
  locale?: string;
  image?: string;
  robots?: string;
}

// What crawlers actually display: a longer title or description is not shown,
// it is cut mid-word by the client.
const TITLE_MAX_LENGTH = 70;
const DESCRIPTION_MAX_LENGTH = 200;

// Text arrives as user content — multi-line, padded, arbitrarily long — so it
// is fitted to a card here rather than by each caller.

const singleLine = (value: string): string =>
  value.replace(/\s+/gu, ' ').trim();

const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 1).trimEnd()}…`;

/** For hand-written XML (`#core/seo/sitemap`); the shell template escapes itself. */
export const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/** Empty means absent: the template then leaves the tag out. */
const present = (value: string | undefined): string | undefined =>
  value === undefined || value.length === 0 ? undefined : value;

/** The shell context for one page, its text fitted to what a card shows. */
export function pageShellContext(
  meta: PageMeta,
  appName: string,
): ShellContext {
  const description =
    meta.description === undefined
      ? undefined
      : truncate(singleLine(meta.description), DESCRIPTION_MAX_LENGTH);

  return {
    appName,
    // A page without a title of its own is still the site's page.
    title:
      truncate(singleLine(meta.title), TITLE_MAX_LENGTH) ||
      truncate(singleLine(appName), TITLE_MAX_LENGTH),
    description: present(description),
    url: present(meta.url),
    locale: present(meta.locale),
    image: present(meta.image),
    robots: present(meta.robots),
  };
}
