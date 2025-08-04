import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import client from 'prom-client';

import { env } from './config.js';
import { JobManager } from './core/jobManager.js';
import { StatsEngine } from './core/statsEngine.js';
import { buildJobRouter } from './api/jobRoutes.js';
import { logger } from './utils/logger.js';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'node:fs';

/* ── singletons ───────────────────────── */
const jm = new JobManager(env.CONCURRENCY);
const se = new StatsEngine();
const openapi = JSON.parse(readFileSync(path.resolve('openapi.json'), 'utf-8'));

jm.on('done', (job) => se.consume(job));
client.collectDefaultMetrics();

/* ── express app ──────────────────────── */
const app = express();

/* serve static dashboard FIRST */
app.use(express.static(path.resolve('public')));

// load your OpenAPI spec
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi));

/* simple request logger */
app.use((req, res, next) => {
  const id = crypto.randomUUID();
  const t = Date.now();
  res.on('finish', () =>
    logger.info(
      `${req.method} ${req.url} ${res.statusCode} ${Date.now() - t}ms id=${id}`,
    ),
  );
  next();
});

/* JSON & routes */
app.use(express.json());
app.use('/', buildJobRouter(jm, se));
app.get('/metrics', async (_req, res) =>
  res
    .type(client.register.contentType)
    .end(await client.register.metrics()),
);

/* ── graceful shutdown & TTL sweeper ─── */
const TTL_MS = env.JOB_TTL * 60_000;
setInterval(() => {
  const expiry = Date.now() - TTL_MS;
  jm.list().forEach((rec) => {
    if (rec.finishedAt && rec.finishedAt.getTime() < expiry) jm.delete(rec.id);
  });
}, 30_000);

const server = app.listen(env.PORT, () =>
  logger.info(`Server listening on ${env.PORT}`),
);

process.on('SIGINT', () => server.close());
process.on('SIGTERM', () => server.close());
