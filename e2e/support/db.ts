import { execSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const backendDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'backend',
);

/**
 * Runs a backend npm script, failing with the child's own diagnostics.
 *
 * `execSync` puts only "Command failed" on its error, and `stdio: "inherit"`
 * sends the child's message to the CI console instead of the test report — so
 * a failure reaches the Playwright artifact with no cause attached. Keep
 * the output, and record `status`/`signal` too: a `SIGKILL` points at the
 * runner OOM-killing the process, a Prisma error code points at the database.
 */
function run(script: string): void {
  try {
    // A shell string rather than `execFileSync`, so `npm` still resolves to
    // `npm.cmd` for local Windows runs.
    execSync(`npm run ${script} -w ../backend`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (err) {
    const { status, signal, stdout, stderr } = err as {
      status?: number;
      signal?: string;
      stdout?: string;
      stderr?: string;
    };

    throw new Error(
      `npm run ${script} failed (status=${status}, signal=${signal})\n` +
        `--- stdout ---\n${stdout ?? ''}\n` +
        `--- stderr ---\n${stderr ?? ''}`,
    );
  }
}

export function resetDatabase(): void {
  run('db:reset');
}

const MARKER = '__e2e_seed__';

/**
 * A long-lived `backend/prisma/seeders/e2e/server.ts` process. Reseeding
 * through it costs only the database work; spawning `npm run db:seed:e2e`
 * per test paid for npm, tsx compilation and a new Prisma connection each
 * time.
 */
export class E2eSeeder {
  private readonly child: ChildProcess;
  private readonly replies: Array<(line: string) => void> = [];
  private stderr = '';
  private exited: string | null = null;

  constructor() {
    // A shell, so `npx` still resolves to `npx.cmd` for local Windows runs.
    this.child = spawn('npx', ['tsx', 'prisma/seeders/e2e/server.ts'], {
      cwd: backendDir,
      env: process.env,
      shell: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    createInterface({ input: this.child.stdout! }).on('line', (line) => {
      if (line.startsWith(`${MARKER} `)) {
        this.replies.shift()?.(line.slice(MARKER.length + 1));
      }
    });

    this.child.stderr!.on('data', (chunk) => {
      // Keep the tail only: enough to explain a failure.
      this.stderr = (this.stderr + chunk).slice(-10_000);
    });

    this.child.on('exit', (code, signal) => {
      this.exited = `status=${code}, signal=${signal}`;
      for (const reply of this.replies.splice(0)) {
        reply(`error ${JSON.stringify('seeder exited')}`);
      }
    });
  }

  async seed(): Promise<void> {
    if (this.exited !== null) {
      throw new Error(this.failure('seeder is not running'));
    }

    const reply = await new Promise<string>((resolve) => {
      this.replies.push(resolve);
      this.child.stdin!.write('seed\n');
    });

    if (reply !== 'ok') {
      const message = JSON.parse(reply.replace(/^error /, '')) as string;
      throw new Error(this.failure(message));
    }
  }

  async close(): Promise<void> {
    if (this.exited !== null) {
      return;
    }

    const exit = new Promise<void>((resolve) =>
      this.child.once('exit', () => resolve()),
    );
    // The server disconnects and exits once its stdin closes.
    this.child.stdin!.end();
    await exit;
  }

  private failure(message: string): string {
    return (
      `e2e seed failed: ${message}` +
      (this.exited !== null ? ` (${this.exited})` : '') +
      `\n--- stderr ---\n${this.stderr}`
    );
  }
}
