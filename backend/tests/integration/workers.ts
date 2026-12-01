import os from 'node:os';
import path from 'node:path';

/**
 * Integration tests run in parallel, one database per Vitest worker: the
 * suite's `globalSetup` creates and migrates `<database>_1` … `<database>_N`,
 * and `worker-env.ts` points each worker at its own (Vitest numbers its
 * workers 1…`maxWorkers` through `VITEST_POOL_ID`).
 *
 * Capped at 4 — the database server shares the machine, and past that the
 * suite is bound by it rather than by the workers. Set `INTEGRATION_WORKERS`
 * to override, e.g. `INTEGRATION_WORKERS=1` to debug serially.
 */
export function integrationWorkerCount(): number {
  const override = Number(process.env.INTEGRATION_WORKERS);
  if (Number.isInteger(override) && override > 0) {
    return override;
  }

  return Math.max(1, Math.min(4, os.availableParallelism()));
}

/** The database URL of a worker: the base URL with `_<id>` on its name. */
export function workerDatabaseUrl(baseUrl: string, workerId: number): string {
  const url = new URL(baseUrl);
  const database = url.pathname.replace(/^\//, '');
  if (!database) {
    throw new Error('DATABASE_URL must name a database.');
  }

  url.pathname = `/${database}_${workerId}`;

  return url.toString();
}

/** The current worker's id, or 1 outside a Vitest worker. */
export function currentWorkerId(): number {
  return Number(process.env.VITEST_POOL_ID ?? 1);
}

/** Storage directory of the current worker, relative to the backend root. */
export function workerStorageDir(dir: 'tmp' | 'uploads'): string {
  return path.join('tests', 'tmp', 'storage', String(currentWorkerId()), dir);
}
