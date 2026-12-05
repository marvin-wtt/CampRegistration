import { afterEach, describe, expect, it } from 'vitest';
import { JobScheduler } from '#core/scheduler/JobScheduler';
import { FileModule } from '#app/file/file.module';
import { EveryTick } from '../scheduler/everyTick.js';

describe('FileModule.registerJobs', () => {
  let scheduler: JobScheduler;

  afterEach(() => {
    scheduler?.stop();
  });

  it.each([
    'tmp-file-cleanup',
    'unused-file-cleanup',
    'unassigned-file-cleanup',
  ])('schedules a running %s job', (name) => {
    scheduler = new JobScheduler(new EveryTick());

    new FileModule().registerJobs(scheduler);

    expect(scheduler.findJob(name)?.isRunning()).toBeTruthy();
  });
});
