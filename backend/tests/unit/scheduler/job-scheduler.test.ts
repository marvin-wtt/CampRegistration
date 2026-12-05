import { afterEach, describe, expect, it, vi } from 'vitest';
import { EveryTick } from './everyTick.js';

const { loggerErrorMock } = vi.hoisted(() => ({
  loggerErrorMock: vi.fn(),
}));

vi.mock('#core/logger', () => ({
  default: {
    warn: vi.fn(),
    error: loggerErrorMock,
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

const { JobScheduler } = await import('#core/scheduler/JobScheduler');
const { getJobContext } = await import('#core/context/jobContext');

describe('JobScheduler', () => {
  let scheduler: InstanceType<typeof JobScheduler>;

  afterEach(() => {
    scheduler.stop();
  });

  it('registers a named job', () => {
    scheduler = new JobScheduler(new EveryTick());

    scheduler.schedule('daily', '0 0 * * *', () => undefined);

    const job = scheduler.findJob('daily');
    expect(job).toBeDefined();
    expect(job?.name).toBe('daily');
  });

  it('ignores duplicate registrations of the same name', () => {
    scheduler = new JobScheduler(new EveryTick());
    const fn = vi.fn();

    scheduler.schedule('daily', '0 0 * * *', fn);
    const first = scheduler.findJob('daily');

    // A second registration with a different pattern must be a no-op.
    scheduler.schedule('daily', '30 1 * * *', vi.fn());
    const second = scheduler.findJob('daily');

    expect(second).toBe(first);
  });

  it('stop() clears all scheduled jobs', () => {
    scheduler = new JobScheduler(new EveryTick());

    scheduler.schedule('a', '0 0 * * *', () => undefined);
    scheduler.schedule('b', '0 1 * * *', () => undefined);

    scheduler.stop();

    expect(scheduler.findJob('a')).toBeUndefined();
    expect(scheduler.findJob('b')).toBeUndefined();
  });

  it('logs the actual error message when a job throws, not an empty JSON-stringified object', async () => {
    scheduler = new JobScheduler(new EveryTick());
    loggerErrorMock.mockClear();

    scheduler.schedule('bounce-poll', '0 0 * * *', () => {
      throw new Error('bad password');
    });

    await scheduler.findJob('bounce-poll')?.trigger();

    expect(loggerErrorMock).toHaveBeenCalledWith('Job failed. bad password');
  });

  it('runs the handler inside a scheduler job context', async () => {
    scheduler = new JobScheduler(new EveryTick());
    let seen: unknown;

    scheduler.schedule('cleanup', '0 0 * * *', async () => {
      await Promise.resolve();
      seen = getJobContext();
    });

    await scheduler.findJob('cleanup')?.trigger();

    expect(seen).toEqual({ source: 'scheduler', name: 'cleanup' });
    expect(getJobContext()).toBeUndefined();
  });

  it('logs job failures inside the job context', async () => {
    scheduler = new JobScheduler(new EveryTick());
    let context: unknown;
    loggerErrorMock.mockImplementationOnce(() => {
      context = getJobContext();
    });

    scheduler.schedule('bounce-poll', '0 0 * * *', () => {
      throw new Error('bad password');
    });

    await scheduler.findJob('bounce-poll')?.trigger();

    expect(context).toEqual({ source: 'scheduler', name: 'bounce-poll' });
  });

  it('skips the handler when another instance claimed the tick', async () => {
    const fn = vi.fn();
    scheduler = new JobScheduler({ claim: () => Promise.resolve(false) });

    scheduler.schedule('cleanup', '0 0 * * *', fn);
    await scheduler.findJob('cleanup')?.trigger();

    expect(fn).not.toHaveBeenCalled();
  });

  it('claims the tick by job name and minute', async () => {
    const claim = vi.fn(() => Promise.resolve(true));
    scheduler = new JobScheduler({ claim });

    scheduler.schedule('cleanup', '0 0 * * *', () => undefined);
    await scheduler.findJob('cleanup')?.trigger();

    const [name, tick] = claim.mock.calls[0] as unknown as [string, Date];
    expect(name).toBe('cleanup');
    expect(tick.getSeconds()).toBe(0);
    expect(tick.getMilliseconds()).toBe(0);
  });
});
