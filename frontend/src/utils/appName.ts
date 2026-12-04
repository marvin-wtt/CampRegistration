/** The name the SPA ships with, used whenever the server named nothing. */
export const DEFAULT_APP_NAME = 'Inscriva';

/**
 * The deployment's name — the backend's `APP_NAME`.
 *
 * The bundle is built once (into the Docker image), so the name cannot be
 * compiled in. The backend writes it into the shell it serves instead, as
 * `<meta name="application-name">` (`backend/src/core/seo/shell.ts`). The Quasar
 * dev server serves its own, unnamed shell, hence the fallback.
 */
export function appName(doc: Document = document): string {
  const content = doc
    .querySelector<HTMLMetaElement>('meta[name="application-name"]')
    ?.content.trim();

  return content || DEFAULT_APP_NAME;
}

// vue-i18n's message syntax: `{…}` interpolation, `@` linked messages, `|`
// plural forms, `%` / `$` reserved for named-format modifiers.
const MESSAGE_SYNTAX = /[{}@|%$]/g;

/**
 * `text` as a vue-i18n message that renders literally. Each special character
 * becomes a literal interpolation (`{'|'}`), the format's own escape — none of
 * them is `'` or `\`, the two that would need escaping inside one.
 */
export function i18nLiteral(text: string): string {
  return text.replace(MESSAGE_SYNTAX, (char) => `{'${char}'}`);
}
