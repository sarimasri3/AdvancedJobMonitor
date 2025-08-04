import { describe, it, expect, beforeEach } from '@jest/globals';
import { StatsEngine } from '../src/core/statsEngine.js';
import type { JobRecord } from '../src/types.js';

/** lightweight pseudo-UUID */
function randomId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Helper to make job records consistent with expected shape
function makeJob(overrides: Partial<JobRecord> & { name: string; startedAt: Date }): JobRecord {
  const base: JobRecord = {
    id: randomId(),
    name: overrides.name,
    args: overrides.args ?? [],
    pid: overrides.pid ?? 1234,
    state: (overrides.state ?? 'COMPLETED') as any,
    startedAt: overrides.startedAt,
    finishedAt: overrides.finishedAt ?? new Date(overrides.startedAt.getTime() + 1000),
    retryCount: overrides.retryCount ?? 0,
    exitCode: overrides.exitCode ?? 0,
  };
  return base;
}

describe('StatsEngine', () => {
  let se: StatsEngine;

  beforeEach(() => {
    se = new StatsEngine();
  });

  it('classifies jobBurstiness into sparse vs bursty appropriately', () => {
    const now = new Date();

    // Sparse: two occurrences far apart -> should go into Sparse
    se.consume(makeJob({ name: 'A', startedAt: now }));
    se.consume(makeJob({ name: 'A', startedAt: new Date(now.getTime() + 5 * 60 * 1000) })); // +5 min

    // Bursty: many quick ones
    for (let i = 0; i < 10; i++) {
      se.consume(makeJob({ name: 'B', startedAt: new Date(now.getTime() + i * 1000) }));
    }

    const snap = se.snapshot();
    expect(snap.jobBurstiness).toBeDefined();
    expect(snap.jobBurstiness.Sparse.total).toBeGreaterThanOrEqual(2);
    expect(snap.jobBurstiness.Bursty.total).toBeGreaterThanOrEqual(10);
  });

  it('evaluates argumentDiversity by distinguishing low, moderate, and high diversity', () => {
    const t0 = new Date();

    // Low diversity: same arg repeated
    se.consume(makeJob({ name: 'lowDiv', startedAt: t0, args: ['--a'] }));
    se.consume(makeJob({ name: 'lowDiv', startedAt: new Date(t0.getTime() + 100), args: ['--a'] }));

    // Moderate diversity: few distinct concatenated strings between 3 and 5
    se.consume(makeJob({ name: 'modDiv', startedAt: new Date(t0.getTime() + 500), args: ['--foo'] }));
    se.consume(makeJob({ name: 'modDiv', startedAt: new Date(t0.getTime() + 600), args: ['--bar'] }));
    se.consume(makeJob({ name: 'modDiv', startedAt: new Date(t0.getTime() + 700), args: ['--baz'] }));

    // High diversity: create 6 distinct argument string variations so uniqueArgs >5
    for (let i = 0; i < 6; i++) {
      se.consume(makeJob({
        name: 'highDiv',
        startedAt: new Date(t0.getTime() + 1000 + i * 100),
        args: [`--arg${i}`],
      }));
    }

    const snap = se.snapshot();
    expect(snap.argumentDiversity).toBeDefined();
    expect(snap.argumentDiversity.Low.total).toBeGreaterThanOrEqual(2);
    expect(snap.argumentDiversity.Moderate.total).toBeGreaterThanOrEqual(3);
    expect(snap.argumentDiversity.High.total).toBeGreaterThanOrEqual(6);
  });

  it('computes successStability rates for stable, flaky, and unstable jobs', () => {
    const base = new Date();

    // Stable: 9 successes, 1 failure
    for (let i = 0; i < 9; i++) {
      se.consume(makeJob({ name: 'stableJob', startedAt: new Date(base.getTime() + i * 100), state: 'COMPLETED' }));
    }
    se.consume(makeJob({ name: 'stableJob', startedAt: new Date(base.getTime() + 1000), state: 'FAILED' }));

    // Flaky-ish: rate ~0.6 (3 success, 2 fail) -> should land in Flaky (rate >0.5 && <=0.8)
    for (let i = 0; i < 3; i++) {
      se.consume(makeJob({ name: 'flakyJob', startedAt: new Date(base.getTime() + 2000 + i * 100), state: 'COMPLETED' }));
    }
    for (let i = 0; i < 2; i++) {
      se.consume(makeJob({ name: 'flakyJob', startedAt: new Date(base.getTime() + 2300 + i * 100), state: 'FAILED' }));
    }

    // Unstable: exactly 50% success (2/4) -> per implementation becomes Unstable, plus another mostly-fail case
    for (let i = 0; i < 2; i++) {
      se.consume(makeJob({ name: 'unstableJob', startedAt: new Date(base.getTime() + 3000 + i * 100), state: 'COMPLETED' }));
    }
    for (let i = 0; i < 2; i++) {
      se.consume(makeJob({ name: 'unstableJob', startedAt: new Date(base.getTime() + 3200 + i * 100), state: 'FAILED' }));
    }

    const snap = se.snapshot();
    expect(snap.successStability).toBeDefined();

    // check classification logic: stable high rate, flaky moderate, unstable low
    const stableBucket = snap.successStability.Stable;
    const flakyBucket = snap.successStability.Flaky;
    const unstableBucket = snap.successStability.Unstable;

    const stableRate = stableBucket.total ? stableBucket.success / stableBucket.total : 0;
    const flakyRate = flakyBucket.total ? flakyBucket.success / flakyBucket.total : 0;
    const unstableRate = unstableBucket.total ? unstableBucket.success / unstableBucket.total : 0;

    expect(stableRate).toBeGreaterThan(0.8);
    expect(flakyRate).toBeGreaterThan(0.5);
    expect(flakyRate).toBeLessThanOrEqual(0.8);
    expect(unstableRate).toBeLessThanOrEqual(0.5);
  });

  it('categorizes jobComplexity into simple, moderate, complex', () => {
    const now = new Date();

    // Simple: one arg
    se.consume(makeJob({ name: 'simple', startedAt: now, args: ['a'] }));

    // Moderate: two jobs each with 2 args -> avg 2
    const m1 = new Date(now.getTime() + 1000);
    se.consume(makeJob({ name: 'moderate', startedAt: m1, args: ['a','b'] }));
    se.consume(makeJob({ name: 'moderate', startedAt: new Date(m1.getTime() + 100), args: ['c','d'] }));

    // Complex: one with 4 args
    const c1 = new Date(now.getTime() + 3000);
    se.consume(makeJob({ name: 'complex', startedAt: c1, args: ['a','b','c','d'] }));

    const snap = se.snapshot();
    expect(snap.jobComplexity).toBeDefined();
    expect(snap.jobComplexity.Simple.total).toBeGreaterThanOrEqual(1);
    expect(snap.jobComplexity.Moderate.total).toBeGreaterThanOrEqual(2);
    expect(snap.jobComplexity.Complex.total).toBeGreaterThanOrEqual(1);
  });

  it('captures executionMomentum categories (improving/stable/degrading)', () => {
    const now = new Date();

    // Degrading: durations increasing
    for (let i = 0; i < 5; i++) {
      const start = new Date(now.getTime() + i * 1000);
      const finish = new Date(start.getTime() + (i + 1) * 1000); // 1s,2s,...
      se.consume(makeJob({ name: 'degrading', startedAt: start, finishedAt: finish, args: [] }));
    }

    // Improving: durations decreasing
    for (let i = 0; i < 5; i++) {
      const start = new Date(now.getTime() + 10000 + i * 1000);
      const finish = new Date(start.getTime() + (5 - i) * 1000); // 5s,4s,...
      se.consume(makeJob({ name: 'improving', startedAt: start, finishedAt: finish, args: [] }));
    }

    // Stable: constant duration
    for (let i = 0; i < 5; i++) {
      const start = new Date(now.getTime() + 20000 + i * 1000);
      const finish = new Date(start.getTime() + 2000);
      se.consume(makeJob({ name: 'stableMomentum', startedAt: start, finishedAt: finish, args: [] }));
    }

    const snap = se.snapshot();
    expect(snap.executionMomentum).toBeDefined();
    expect(Object.values(snap.executionMomentum).some(b => b.total > 0)).toBe(true);
  });

  it('categorizes retryPatterns (rare/occasional/frequent)', () => {
    const base = new Date();

    // Rare: retryCount 0
    se.consume(makeJob({ name: 'rare', startedAt: base, retryCount: 0 }));

    // Occasional: two jobs with retryCount 1 average 1 -> Occasional
    se.consume(makeJob({ name: 'occasional', startedAt: new Date(base.getTime() + 1000), retryCount: 1 }));
    se.consume(makeJob({ name: 'occasional', startedAt: new Date(base.getTime() + 1100), retryCount: 1 }));

    // Frequent: high retry counts (average 3.5)
    se.consume(makeJob({ name: 'frequent', startedAt: new Date(base.getTime() + 2000), retryCount: 3 }));
    se.consume(makeJob({ name: 'frequent', startedAt: new Date(base.getTime() + 2100), retryCount: 4 }));

    const snap = se.snapshot();
    expect(snap.retryPatterns).toBeDefined();
    expect(snap.retryPatterns.Rare.total).toBeGreaterThanOrEqual(1);
    expect(snap.retryPatterns.Occasional.total).toBeGreaterThanOrEqual(2);
    expect(snap.retryPatterns.Frequent.total).toBeGreaterThanOrEqual(2);
  });

  it('assigns resourceSignature buckets correctly', () => {
    const base = new Date();

    // Light: short duration & small arg count
    se.consume(makeJob({ name: 'light', startedAt: base, args: ['a'], finishedAt: new Date(base.getTime() + 500) }));

    // Medium: duration 3000ms with 1 arg => complexityRatio=3000 between 2000 and 5000
    se.consume(makeJob({ name: 'medium', startedAt: new Date(base.getTime() + 1000), args: ['a'], finishedAt: new Date(base.getTime() + 4000) }));

    // Heavy: long duration with few args
    se.consume(makeJob({ name: 'heavy', startedAt: new Date(base.getTime() + 5000), args: ['a'], finishedAt: new Date(base.getTime() + 15000) }));

    const snap = se.snapshot();
    expect(snap.resourceSignature).toBeDefined();
    expect(snap.resourceSignature.Light.total).toBeGreaterThanOrEqual(1);
    expect(snap.resourceSignature.Medium.total).toBeGreaterThanOrEqual(1);
    expect(snap.resourceSignature.Heavy.total).toBeGreaterThanOrEqual(1);
  });
});
