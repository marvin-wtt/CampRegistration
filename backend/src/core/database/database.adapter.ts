import { PrismaPg } from '@prisma/adapter-pg';

/**
 * The columns are `timestamp` without a time zone holding UTC. Pinning the
 * session to UTC keeps `CURRENT_TIMESTAMP` defaults and comparisons with
 * `now()` correct whatever the server's `TimeZone` is.
 */
export function createPgAdapter(connectionString: string): PrismaPg {
  return new PrismaPg({ connectionString, options: '-c TimeZone=UTC' });
}
