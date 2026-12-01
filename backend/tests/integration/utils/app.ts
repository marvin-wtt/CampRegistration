import type { Express } from 'express';

// The booted app lives here rather than in `setup.ts`: Vitest re-evaluates
// setup files for every test file, and with `isolate: false` a helper that
// imported `app` from an earlier evaluation would keep that copy's binding —
// the app of a file that has already shut down. This module is evaluated once
// per worker, so every importer sees the current app.
export let app: Express | undefined;

export function setApp(value: Express | undefined): void {
  app = value;
}
