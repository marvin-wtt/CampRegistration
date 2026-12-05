/**
 * What the SPA shell's `<head>` is rendered from.
 *
 * `frontend/index.html` is a Handlebars template over these fields. The
 * backend renders it for every page it serves (`backend/src/core/seo/shell.ts`)
 * and the dev server for every page it serves (`frontend/quasar.config.ts`), so
 * both produce the same head. Values are plain text — Handlebars escapes them.
 */
export interface ShellContext {
  /** The deployment's name — the backend's `APP_NAME`. */
  appName: string;
  /** The document title, also the link preview's. */
  title: string;
  /** Replaces the build's default description (`productDescription`). */
  description?: string;
  /** The canonical URL, also `og:url`. */
  url?: string;
  /** Open Graph form: `de` or `de_DE`. */
  locale?: string;
  /** The link preview's image; selects the large card. */
  image?: string;
  /** e.g. `noindex`; omitted means indexable. */
  robots?: string;
  /** `PublicConfig` as JSON — filled in for every page by the renderer. */
  config?: string;
}

/**
 * Deployment settings the SPA reads at runtime, so one build serves every
 * deployment. Everything here is visible to any visitor.
 */
export interface PublicConfig {
  /** The form editor's SurveyJS license key — the backend's `SURVEYJS_LICENSE_KEY`. */
  surveyJsLicenseKey?: string;
}
