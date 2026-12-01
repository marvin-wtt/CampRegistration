import './mocks/mockRateLimiter.js';

import resetDb from './utils/reset-db.js';
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';
import fse from 'fs-extra';
import { resolve } from '#core/ioc/container';
import { JobScheduler } from '#core/scheduler/JobScheduler';
import { boot, shutdown } from '#boot.js';
import { createApp } from '#app.js';
import config from '#config/index';
import { mockQueue } from './mocks/mockQueue.js';
import { mockMailer } from './mocks/mockMailer.js';
import { setApp } from './utils/app.js';

export { app } from './utils/app.js';

export async function bootApp() {
  await boot({ overrideBindings: mockQueue });

  setApp(createApp());
}

export async function restartApp() {
  await stopApp();
  await bootApp();
}

export async function stopApp() {
  await shutdown();
  setApp(undefined);
}

beforeAll(bootApp);

beforeEach(async () => {
  mockMailer();

  await resetDb();
  // This worker's own directories — see `worker-env.ts`.
  await clearDirectory(config.storage.tmpDir);
  await clearDirectory(config.storage.uploadDir);
  resolve(JobScheduler).stop();
});

async function clearDirectory(directory: string) {
  await fse.ensureDir(directory);
  await fse.emptyDir(directory);
}

afterAll(async () => {
  vi.clearAllMocks();
  vi.resetAllMocks();
});

afterAll(stopApp);
