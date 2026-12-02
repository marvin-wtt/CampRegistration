import { PrismaClient } from '#generated/prisma/client.js';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/**
 * Plain Prisma client shared by the prisma/ tooling (data-migrations,
 * factories/seeders and scripts). Unlike `#core/database`, it deliberately
 * omits the soft-delete extension so these tools operate on raw rows.
 */
const prisma = new PrismaClient({
  // The adapter's uncached prepared statements stall ~40 ms per statement
  // inside a transaction (so every `create`); the text protocol does not.
  adapter: new PrismaMariaDb(process.env.DATABASE_URL ?? '', {
    useTextProtocol: true,
  }),
});

export default prisma;
