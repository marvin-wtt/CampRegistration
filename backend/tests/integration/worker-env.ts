// First setup file of the integration suite: points this worker at its own
// database, Redis database and storage directories before anything reads the
// environment (`#config/environment` validates it once, on first import).
//
// Setup files run again for every test file, and with `isolate: false` the
// process — and its environment — outlives them, so this must be idempotent:
// the base URL is kept aside on first run and every worker URL derived from it.
import {
  currentWorkerId,
  workerDatabaseUrl,
  workerStorageDir,
} from './workers.js';

const workerId = currentWorkerId();

process.env.INTEGRATION_BASE_DATABASE_URL ??= process.env.DATABASE_URL;

const baseUrl = process.env.INTEGRATION_BASE_DATABASE_URL;
if (!baseUrl) {
  throw new Error('DATABASE_URL is not set for the integration tests.');
}

process.env.DATABASE_URL = workerDatabaseUrl(baseUrl, workerId);
process.env.REDIS_DB = String(workerId);
process.env.TMP_DIR = workerStorageDir('tmp');
process.env.UPLOAD_DIR = workerStorageDir('uploads');
