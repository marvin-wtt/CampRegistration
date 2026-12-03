import { PrismaClient } from '#generated/prisma/client.js';
import { createPgAdapter } from '#core/database/database.adapter';

const prisma = new PrismaClient({
  adapter: createPgAdapter(process.env.DATABASE_URL!),
});

export default prisma;
