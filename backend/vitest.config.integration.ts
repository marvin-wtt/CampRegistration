import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import { integrationWorkerCount } from './tests/integration/workers.js';

export default defineConfig({
  plugins: [tsconfigPaths({ projects: ['./tsconfig.test.json'] })],
  test: {
    name: 'integration',
    include: ['tests/integration/**/*.test.ts'],
    // Each worker gets its own database, Redis database and storage
    // directories (`tests/integration/workers.ts`), created by globalSetup.
    maxWorkers: integrationWorkerCount(),
    // Projects with different `maxWorkers` must run in separate groups; in
    // the combined run (`vitest.config.ts`) this one goes after `unit`.
    sequence: { groupOrder: 1 },
    globalSetup: ['tests/integration/global-setup.ts'],
    // Reuse one module graph per worker instead of re-importing the whole app
    // for every file — that import and boot was about half the suite's time.
    // Setup files still run per file; state they share lives in modules they
    // import (see `tests/integration/utils/app.ts`).
    isolate: false,
    // `worker-env.ts` must run first: it sets the environment the app's
    // config reads on first import.
    setupFiles: [
      'tests/integration/worker-env.ts',
      'tests/integration/setup.ts',
    ],
    coverage: {
      enabled: true,
      include: ['src/**/*.ts'],
      exclude: ['src/i18n/**', '**/*.d.ts', '**/entry.js', '**/index.ts'],
      provider: 'v8',
      reporter: ['html', 'text', 'json', 'json-summary', 'clover'],
      reportsDirectory: './tests/integration/coverage',
      reportOnFailure: true,
    },
    restoreMocks: true,
  },
});
