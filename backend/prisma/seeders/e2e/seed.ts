import prisma from '../../client.js';
import { seedE2eUsers } from './user.seeder.js';
import { seedE2eOrganizations } from './organization.seeder.js';
import { seedE2eEvents } from './event.seeder.js';
import { seedE2eEventManagers } from './event-manager.seeder.js';
import { seedE2eRegistrations } from './registration.seeder.js';

let tableNames: string[] | undefined;

/**
 * Empties every table. DELETE rather than TRUNCATE: TRUNCATE is DDL, so each
 * table pays for an implicit commit, and this runs before every e2e test.
 * The table list is read once per process.
 */
async function clearAll(): Promise<void> {
  tableNames ??= (
    await prisma.$queryRaw<Array<{ TABLE_NAME: string }>>`
      SELECT TABLE_NAME FROM information_schema.tables
      WHERE table_schema = DATABASE() AND TABLE_NAME <> '_prisma_migrations'`
  ).map((row) => row.TABLE_NAME);

  const tables = tableNames;

  // Interactive, so `SET FOREIGN_KEY_CHECKS` (session-scoped) and the
  // deletes share one connection. The default 5s timeout is too short on a
  // loaded CI runner.
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SET FOREIGN_KEY_CHECKS = 0`;
      for (const table of tables) {
        await tx.$executeRawUnsafe(`DELETE FROM \`${table}\``);
      }
      await tx.$executeRaw`SET FOREIGN_KEY_CHECKS = 1`;
    },
    { maxWait: 10_000, timeout: 60_000 },
  );
}

/**
 * Waits for the app's queue to finish the jobs it is running, e.g. a mail
 * the previous test triggered. Clearing the tables under a running job breaks
 * its bookkeeping, and the mail it is sending would land in MailDev while the
 * next test empties it — MailDev crashes when a message is deleted mid-save.
 * Pending jobs are simply deleted with everything else: they never start.
 */
async function waitForRunningJobs(timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while ((await prisma.job.count({ where: { status: 'RUNNING' } })) > 0) {
    if (Date.now() > deadline) {
      // Better a reset that races a job than a test that never starts.
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** Resets the database to the e2e fixture state. */
export async function seedE2e(): Promise<void> {
  await waitForRunningJobs();
  await clearAll();
  await seedE2eUsers();
  await seedE2eOrganizations();
  await seedE2eEvents();
  await seedE2eEventManagers();
  await seedE2eRegistrations();
}
