import { test as base } from '@playwright/test';
import { E2eSeeder } from './db';
import { deleteAllMessages } from './maildev';

export const test = base.extend<object, { seeder: E2eSeeder }>({
  // One seeder process per worker, reused by every test it runs.
  seeder: [
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      const seeder = new E2eSeeder();
      await use(seeder);
      await seeder.close();
    },
    { scope: 'worker' },
  ],

  page: async ({ page, seeder }, use) => {
    await seeder.seed();
    await deleteAllMessages();

    // helmet's default CSP sends `upgrade-insecure-requests`, which makes
    // the browser silently rewrite http:// requests to https://. Chromium
    // and Firefox tolerate that against localhost, but WebKit enforces it
    // strictly and fails with "SSL connect error" since the e2e server has
    // no TLS listener. The directive only takes effect via the top-level
    // document response, so only that request needs rewriting — routing
    // every request would re-fetch (and log) each one individually.
    await page.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') {
        return route.continue();
      }

      const response = await route.fetch();
      const headers = response.headers();
      delete headers['content-security-policy'];

      await route.fulfill({ response, headers });
    });

    await use(page);
  },
});

export { expect } from '@playwright/test';
