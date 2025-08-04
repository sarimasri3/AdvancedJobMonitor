import request from 'supertest';
import express from 'express';
import path from 'node:path';
import { describe, it, beforeAll, afterAll, expect } from '@jest/globals';
import { JobManager } from '../src/core/jobManager.js';
import { StatsEngine } from '../src/core/statsEngine.js';
import { buildJobRouter } from '../src/api/jobRoutes.js';

describe('API integration', () => {
  let app: express.Express;
  let server: any;

  beforeAll(() => {
    const jm = new JobManager(1);
    const se = new StatsEngine();
    jm.on('done', (job) => se.consume(job));

    app = express();
    app.use(express.json());
    app.use('/', buildJobRouter(jm, se));
    app.use(express.static(path.resolve('public')));
    server = app.listen(0);
  });

  afterAll(() => {
    server.close();
  });

  it('launches a job and returns it in stats and /jobs', async () => {
    const postResp = await request(server)
      .post('/jobs')
      .send({ name: 'apitest', args: [] })
      .expect(res => {
        if (![200, 202].includes(res.status)) throw new Error(`Unexpected status ${res.status}`);
      });

    expect(postResp.body).toHaveProperty('id');
    const jobId: string = postResp.body.id;

    // wait until stats show at least one job (with timeout)
    let statsBody: any = null;
    for (let i = 0; i < 20; i++) {
      const statsResp = await request(server).get('/stats').expect(200);
      statsBody = statsResp.body;
      if (statsBody && typeof statsBody.total === 'number' && statsBody.total >= 1) break;
      await new Promise(r => setTimeout(r, 300));
    }

    expect(statsBody).not.toBeNull();
    expect(typeof statsBody.total).toBe('number');
    expect(statsBody.total).toBeGreaterThanOrEqual(1);
    expect(typeof statsBody.successRate).toBe('number');
    expect(statsBody.successRate).toBeGreaterThanOrEqual(0);
    expect(statsBody.successRate).toBeLessThanOrEqual(1);

    const jobsResp = await request(server).get('/jobs').expect(200);
    expect(Array.isArray(jobsResp.body)).toBe(true);
    const found = jobsResp.body.find((j: any) => j.id === jobId);
    expect(found).toBeDefined();
    expect(found.name).toBe('apitest');
    expect(found).toHaveProperty('state');
    expect(found).toHaveProperty('startedAt');
  }, 20000);

});
