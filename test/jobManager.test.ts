import { once } from 'node:events';
import { describe, it, expect } from '@jest/globals';
import { JobManager } from '../src/core/jobManager.js';

describe('JobManager', () => {
  it('completes a basic job successfully', async () => {
    const jm = new JobManager(1);
    const job = jm.start('simple-job', []);
    const [finishedJob] = await once(jm, 'done');

    expect(finishedJob).toBeDefined();
    expect(finishedJob.name).toBe('simple-job');
    expect(finishedJob.state).toBe('COMPLETED');
    expect(typeof finishedJob.retryCount).toBe('number');
    expect(finishedJob.startedAt).toBeInstanceOf(Date);
    expect(finishedJob.finishedAt).toBeInstanceOf(Date);
    expect(finishedJob.finishedAt!.getTime()).toBeGreaterThan(finishedJob.startedAt.getTime());
  }, 20000); // timeout

  it('retries a flaky job and reports retryCount appropriately', async () => {
    const jm = new JobManager(1);
    jm.start('flaky-job', ['--flaky']);
    const [finishedJob] = await once(jm, 'done');

    expect(finishedJob).toBeDefined();
    expect(['COMPLETED', 'RETRY_FAILED', 'FAILED']).toContain(finishedJob.state);
    expect(typeof finishedJob.retryCount).toBe('number');
    if (finishedJob.state !== 'COMPLETED') {
      expect(finishedJob.retryCount).toBeGreaterThan(0);
    }
  }, 20000);
});
