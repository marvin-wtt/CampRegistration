import type { Express } from 'express';
import { boot } from '#boot.js';
import { createApp } from '#app.js';
import { mockQueue } from '../mocks/mockQueue.js';

// The app is booted once per worker, not once per test file. With
// `isolate: false` the module graph — the DI container, the API router, the
// permission registry — outlives each file, and `boot()` adds to all of them
// rather than replacing what's there: booting again fails on duplicate
// bindings. Tests still start from a clean slate through `setup.ts`, which
// empties the database and storage before every test.
//
// This module, unlike `setup.ts`, is evaluated only once per worker (Vitest
// re-evaluates setup files for every test file), so every importer sees the
// same app.
export let app: Express | undefined;

let booting: Promise<void> | undefined;

export function bootOnce(): Promise<void> {
  booting ??= (async () => {
    await boot({ overrideBindings: mockQueue });
    app = createApp();
  })();

  return booting;
}
