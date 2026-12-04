/**
 * The product's identity, shared by every workspace so the web UI, emails and
 * link previews cannot drift apart.
 */

/** The name used whenever the deployment names nothing (`APP_NAME`). */
export const DEFAULT_APP_NAME = 'Inscriva';

/**
 * The Material 3 seed color. The frontend generates its theme from it at build
 * time (`frontend/quasar.config.ts`), so it is not configurable at runtime.
 */
export const BRAND_SOURCE_COLOR = '#4573ff';

/**
 * The light-mode primary the theme derives from {@link BRAND_SOURCE_COLOR}
 * (`--md3-primary--light`), for places that cannot read the theme: emails.
 * `frontend/src/utils/brand.vitest.spec.ts` fails when the two drift apart.
 */
export const BRAND_PRIMARY_COLOR = '#505d8c';
