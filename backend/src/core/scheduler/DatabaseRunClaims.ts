import { injectable } from 'inversify';
import prisma from '#core/database/database.client';
import { Prisma } from '#generated/prisma/client.js';
import { RunClaims } from '#core/scheduler/RunClaims';

const RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/** Claims a tick by inserting its row; the primary key admits one per tick. */
@injectable()
export class DatabaseRunClaims extends RunClaims {
  async claim(name: string, tick: Date): Promise<boolean> {
    try {
      await prisma.scheduledJobRun.create({ data: { name, runAt: tick } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }

    await prisma.scheduledJobRun.deleteMany({
      where: { name, runAt: { lt: new Date(tick.getTime() - RETENTION_MS) } },
    });

    return true;
  }
}
