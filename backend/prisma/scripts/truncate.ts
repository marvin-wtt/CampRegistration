import { pathToFileURL } from 'node:url';
import type { PrismaClient } from '#generated/prisma/client.js';
import prisma from '../client.js';

type RawClient = Pick<PrismaClient, '$queryRaw' | '$executeRawUnsafe'>;

const tableCache = new WeakMap<RawClient, string>();

async function tableList(client: RawClient): Promise<string> {
  const cached = tableCache.get(client);
  if (cached !== undefined) return cached;

  const rows = await client.$queryRaw<Array<{ table_name: string }>>`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations'
    ORDER BY table_name
  `;

  const list = rows
    .map(({ table_name }) => `public."${table_name.replace(/"/g, '""')}"`)
    .join(', ');
  tableCache.set(client, list);

  return list;
}

/**
 * Empties every table in one TRUNCATE, which satisfies the foreign keys. A
 * running app can hold the same tables in another order (e.g. a queue poll),
 * so a deadlock (P2034) is retried rather than failing the reset.
 */
export async function truncateTables(client: RawClient): Promise<void> {
  const tables = await tableList(client);
  if (tables === '') return;

  for (let attempt = 1; ; attempt++) {
    try {
      await client.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTRICT`);
      return;
    } catch (error) {
      const code = (error as { code?: unknown }).code;
      if (code !== 'P2034' || attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
}

export async function main() {
  await truncateTables(prisma);
}

const isMainModule =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  main()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
