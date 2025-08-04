#!/usr/bin/env node
/**
 * Demo launcher that generates a rich mix of jobs so every custom metric
 * bucket (burstiness, retries, complexity, momentum, etc.) gets populated.
 *
 *   node scripts/demo.js
 */

import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const API = 'http://localhost:3000/jobs';

/* helpers */
const post = body =>
  fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then(r => r.ok ? r.json() : r.text().then(t => Promise.reject(t)));

/* phase helpers */
async function phase(label, count, templateFn, gapMs) {
  process.stdout.write(`\n${label.padEnd(15)} `);
  for (let i = 0; i < count; i++) {
    await post(templateFn(i));
    process.stdout.write('.');
    await sleep(gapMs);
  }
}

/* ------------------------------------------------------------------ */
/*                   PHASES THAT HIT EVERY METRIC                      */
/* ------------------------------------------------------------------ */
(async () => {
  try {
    /* 1. sparse simple jobs */
    await phase(
      'SIMPLE-SPARSE',
      20,
      i => ({
        name: `simple-${i}`,
        args: [],
      }),
      600,
    );

    /* 2. bursty quick jobs (creates “Bursty” bucket) */
    await phase(
      'BURSTY',
      40,
      i => ({
        name: `burst-${Math.floor(i / 5)}`, // same name repeated quickly
        args: [],
      }),
      80,
    );

    /* 3. complex argument diversity */
    const flags = ['--alpha', '--beta', '--gamma', '--delta', '--epsilon'];
    await phase(
      'COMPLEX',
      60,
      i => ({
        name: `complex-${i}`,
        args: flags.slice(0, (i % flags.length) + 1),
      }),
      150,
    );

    /* 4. flaky / retry jobs (hits success-stability + retry buckets) */
    await phase(
      'FLAKY',
      40,
      i => ({
        name: `flaky-${i % 8}`, // a handful of names that sometimes fail
        args: ['--flaky'],
      }),
      200,
    );

    /* 5. heavy, long-running jobs (hits resource-signature “Heavy”) */
    await phase(
      'HEAVY',
      40,
      i => ({
        name: `heavy-${i}`,
        args: ['--sleep', '8000', ...(i % 3 === 0 ? ['--force-fail'] : [])],
      }),
      120,
    );

    console.log('\n✅  Demo complete — open http://localhost:3000/dashboard.html');
  } catch (err) {
    console.error('\n❌  Demo aborted:', err);
  }
})();
