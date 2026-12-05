import { afterEach, describe, expect, it } from 'vitest';
import { JobScheduler } from '#core/scheduler/JobScheduler';
import { AuditModule } from '#app/audit/audit.module';
import { EveryTick } from '../scheduler/everyTick.js';

describe('AuditModule.registerJobs', () => {
  let scheduler: JobScheduler;

  afterEach(() => {
    scheduler?.stop();
  });

  it('schedules a running audit-log-retention-cleanup job', () => {
    scheduler = new JobScheduler(new EveryTick());

    new AuditModule().registerJobs(scheduler);

    const job = scheduler.findJob('audit-log-retention-cleanup');

    expect(job?.isRunning()).toBeTruthy();
  });
});
