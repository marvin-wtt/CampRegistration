/**
 * A shell template shaped like the built `frontend/index.html`: minified, the
 * build-time description already filled in, attribute quotes kept
 * (`removeAttributeQuotes: false`). Backend tests stay independent of the
 * frontend workspace; the real template is covered end to end.
 */
export const SHELL_TEMPLATE =
  '<!doctype html><html><head>' +
  '<meta charset="utf-8"><title>{{title}}</title>' +
  '<meta name="application-name" content="{{appName}}">' +
  '<meta name="description" content="{{#if description}}{{description}}{{else}}Built-in description{{/if}}">' +
  '{{#if robots}}<meta name="robots" content="{{robots}}">{{/if}}' +
  '{{#if url}}<link rel="canonical" href="{{url}}">{{/if}}' +
  '<meta property="og:type" content="website">' +
  '<meta property="og:site_name" content="{{appName}}">' +
  '<meta property="og:title" content="{{title}}">' +
  '<meta property="og:description" content="{{#if description}}{{description}}{{else}}Built-in description{{/if}}">' +
  '{{#if url}}<meta property="og:url" content="{{url}}">{{/if}}' +
  '{{#if locale}}<meta property="og:locale" content="{{locale}}">{{/if}}' +
  '{{#if image}}<meta property="og:image" content="{{image}}">{{/if}}' +
  '<meta name="twitter:card" content="{{#if image}}summary_large_image{{else}}summary{{/if}}">' +
  '</head><body><div id="q-app"></div></body></html>';

/** The body marker of `SHELL_TEMPLATE`, which rendering must leave alone. */
export const SHELL_BODY = '<div id="q-app"></div>';

// The source spreads a tag's attributes over several lines; one space keeps
// the lookups below independent of that formatting.
const flatten = (html: string): string => html.replace(/\s+/g, ' ');

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The `content` of every `<meta {attribute}="{key}">`, in document order. */
export function metaContents(
  html: string,
  attribute: 'name' | 'property',
  key: string,
): string[] {
  const pattern = new RegExp(
    `<meta ${attribute}="${escapeRegExp(key)}" content="([^"]*)"`,
    'g',
  );

  return [...flatten(html).matchAll(pattern)].map((match) => match[1]);
}

/** The single `content` of `<meta {attribute}="{key}">`, or `null` if absent. */
export function metaContent(
  html: string,
  attribute: 'name' | 'property',
  key: string,
): string | null {
  const contents = metaContents(html, attribute, key);
  if (contents.length > 1) {
    throw new Error(
      `<meta ${attribute}="${key}"> appears ${contents.length.toString()} times`,
    );
  }

  return contents[0] ?? null;
}

/** The document `<title>`. */
export function titleOf(html: string): string | null {
  return /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? null;
}

/** The canonical link's `href`, or `null` if absent. */
export function canonicalOf(html: string): string | null {
  return (
    /<link rel="canonical" href="([^"]*)"/.exec(flatten(html))?.[1] ?? null
  );
}
