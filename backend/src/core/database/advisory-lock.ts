import type { PrismaTransaction } from '#core/database/transaction';

/**
 * Takes a transaction-scoped advisory lock on `key`, released at commit or
 * rollback. Shared holders run side by side; an exclusive one waits for them
 * all and blocks new ones.
 */
export async function advisoryLock(
  tx: Pick<PrismaTransaction, '$queryRaw'>,
  key: string,
  mode: 'shared' | 'exclusive' = 'exclusive',
): Promise<void> {
  if (mode === 'shared') {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock_shared(hashtext(${key}))`;
  } else {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtext(${key}))`;
  }
}
