import { spawn } from 'node:child_process';
import path from 'node:path';
import { integrationWorkerCount, workerDatabaseUrl } from './workers.js';

const backendRoot = path.resolve(import.meta.dirname, '..', '..');

/**
 * Recreates and migrates one database per worker (see `workers.ts`), so the
 * workers never share rows and each starts from the current schema.
 *
 * The database user needs CREATEDB, not just access to the database named in
 * DATABASE_URL — CI connects as the `postgres` superuser.
 */
export default async function setup(): Promise<void> {
  const baseUrl = process.env.DATABASE_URL;
  if (!baseUrl) {
    throw new Error('DATABASE_URL is not set for the integration tests.');
  }

  const urls = Array.from({ length: integrationWorkerCount() }, (_, i) =>
    workerDatabaseUrl(baseUrl, i + 1),
  );

  // `db execute` runs against the configured datasource, i.e. the base
  // database, which only has to exist for the connection to open. One
  // statement per call: Postgres runs a multi-statement script as one
  // transaction, and DROP/CREATE DATABASE refuse to run inside one.
  await Promise.all(
    urls.map(async (url) => {
      const name = new URL(url).pathname.slice(1);
      await prisma(
        ['db', 'execute', '--stdin'],
        baseUrl,
        `DROP DATABASE IF EXISTS "${name}" WITH (FORCE);`,
      );
      await prisma(
        ['db', 'execute', '--stdin'],
        baseUrl,
        `CREATE DATABASE "${name}";`,
      );
      await prisma(['migrate', 'deploy'], url);
    }),
  );
}

function prisma(args: string[], databaseUrl: string, stdin?: string) {
  return new Promise<void>((resolve, reject) => {
    // A shell, so `npx` still resolves to `npx.cmd` on Windows.
    const child = spawn('npx', ['prisma', ...args], {
      cwd: backendRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      shell: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let output = '';
    child.stdout.on('data', (chunk) => (output += chunk));
    child.stderr.on('data', (chunk) => (output += chunk));
    child.stdin.end(stdin ?? '');

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      const database = new URL(databaseUrl).pathname.slice(1);
      reject(
        new Error(
          `prisma ${args.join(' ')} failed for ${database} (exit ${code}):\n${output}`,
        ),
      );
    });
  });
}
