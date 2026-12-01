import './mocks/mockRateLimiter.js';

import resetDb from './utils/reset-db.js';
import { afterAll, beforeAll, beforeEach, vi } from 'vitest';
import fse from 'fs-extra';
import { resolve } from '#core/ioc/container';
import { JobScheduler } from '#core/scheduler/JobScheduler';
import config from '#config/index';
import { mockMailer } from './mocks/mockMailer.js';
import { bootOnce } from './utils/app.js';

export { app } from './utils/app.js';

// Once per worker — see `utils/app.ts`. The worker process exits after its
// last file, so there is no matching shutdown.
beforeAll(bootOnce);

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
