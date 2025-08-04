import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { logger } from '../utils/logger.js';
import type { JobRecord } from '../types.js';

export class JobManager extends EventEmitter {
  #records = new Map<string, JobRecord>();
  #concurrencyLimit: number;
  #running = 0;

  constructor(concurrencyLimit = 4) {
    super();
    this.#concurrencyLimit = concurrencyLimit;
  }

  /** List a shallow copy of all job records. */
  list(): JobRecord[] {
    return Array.from(this.#records.values());
  }

  /** Remove a job from memory (TTL sweeper calls this). */
  delete(id: string): boolean {
    return this.#records.delete(id);
  }

  /** Launch a new job and immediately return its JobRecord. */
  start(name: string, args: string[] = []): JobRecord {
    const record: JobRecord = {
      id: crypto.randomUUID(),
      name,
      args,
      pid: null,
      state: 'NEW',
      startedAt: new Date(),
      retryCount: 0,
    };

    this.#records.set(record.id, record);
    this.#spawn(record);
    return record;
  }

  // ────────────────────────────────────────────────────────────────────────────────
  // Internals
  // ────────────────────────────────────────────────────────────────────────────────

  #spawn(rec: JobRecord) {
    if (this.#running >= this.#concurrencyLimit) {
      // simple back-pressure: try again shortly
      setTimeout(() => this.#spawn(rec), 250);
      return;
    }

    this.#running++;
    const exe =
      process.platform === 'win32'
        ? 'workers\\worker.exe'
        : './workers/worker';
    const child = spawn(exe, rec.args, { stdio: 'ignore' });

    rec.pid = child.pid!;
    rec.state = rec.retryCount === 0 ? 'RUNNING' : 'RETRIED';
    logger.info({ jobId: rec.id, pid: rec.pid }, 'job spawned');

    child.once('exit', (code) => {
      this.#running--;
      rec.exitCode = code;
      rec.finishedAt = new Date();

      if (code === 0) {
        rec.state = 'COMPLETED';
      } else if (rec.retryCount === 0) {
        rec.state = 'FAILED';
        rec.retryCount = 1;
        this.#spawn(rec); // one retry allowed
        return;
      } else {
        rec.state = 'RETRY_FAILED';
      }

      this.emit('done', rec);
    });

    child.once('error', (err) => {
      this.#running--;
      logger.error({ err, jobId: rec.id }, 'child_process error');
      rec.state = 'FAILED';
      this.emit('done', rec);
    });
  }
}
