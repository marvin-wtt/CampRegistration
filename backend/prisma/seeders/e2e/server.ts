import { createInterface } from 'node:readline';
import prisma from '../../client.js';
import { seedE2e } from './seed.js';

/**
 * Long-lived e2e seeder: the Playwright suite starts one per worker and
 * reseeds through it before every test, so tsx compilation and the Prisma
 * connection are paid once instead of once per test.
 *
 * Protocol (line-based): each `seed` line on stdin is answered on stdout with
 * `__e2e_seed__ ok` or `__e2e_seed__ error <JSON message>`. Anything else on
 * stdout is ignored by the caller. The process exits when stdin closes.
 */
const MARKER = '__e2e_seed__';

const lines = createInterface({ input: process.stdin });

// Requests are handled one at a time; the caller never pipelines them.
let queue = Promise.resolve();

lines.on('line', (line) => {
  if (line.trim() !== 'seed') {
    return;
  }

  queue = queue.then(async () => {
    try {
      await seedE2e();
      process.stdout.write(`${MARKER} ok\n`);
    } catch (e) {
      const message = e instanceof Error ? (e.stack ?? e.message) : String(e);
      process.stdout.write(`${MARKER} error ${JSON.stringify(message)}\n`);
    }
  });
});

lines.on('close', () => {
  void queue.finally(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
});
