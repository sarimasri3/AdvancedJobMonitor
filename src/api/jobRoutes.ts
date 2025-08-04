import { Router } from 'express';
import { z } from 'zod';
import type { JobManager } from '../core/jobManager.js';
import type { StatsEngine } from '../core/statsEngine.js';

export function buildJobRouter(jm: JobManager, se: StatsEngine) {
  const r = Router();

  r.post('/jobs', (req, res) => {
    const schema = z.object({
      name: z.string().min(1),
      args: z.array(z.string()).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json(parsed.error);

    const job = jm.start(parsed.data.name, parsed.data.args ?? []);
    res.status(202).json(job);
  });

  r.get('/jobs', (_req, res) => {
    res.json(jm.list());
  });

  r.get('/stats', (_req, res) => {
    res.json(se.snapshot());
  });

  return r;
}
