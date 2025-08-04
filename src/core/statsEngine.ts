import type { JobRecord, MetricSnapshot, Bucket } from '../types.js';

export class StatsEngine {
  #history = new Map<string, JobRecord[]>();

  consume(job: JobRecord) {
    if (!this.#history.has(job.name)) this.#history.set(job.name, []);
    this.#history.get(job.name)?.push(job);
  }

  snapshot(): MetricSnapshot {
    const totalJobs = Array.from(this.#history.values()).flat();
    const total = totalJobs.length;
    const successCount = totalJobs.filter(j => j.state === 'COMPLETED').length;
    const successRate = total ? successCount / total : 0;

    const mkBucket = <T extends string>(keys: T[]) =>
      Object.fromEntries(keys.map(k => [k, { total: 0, success: 0 }])) as Record<T, Bucket>;

    const metrics: MetricSnapshot = {
      total, successRate,
      jobBurstiness: mkBucket(['Sparse', 'Normal', 'Bursty']),
      argumentDiversity: mkBucket(['Low', 'Moderate', 'High']),
      successStability: mkBucket(['Stable', 'Flaky', 'Unstable']),
      jobComplexity: mkBucket(['Simple', 'Moderate', 'Complex']),
      executionMomentum: mkBucket(['Improving', 'Stable', 'Degrading']),
      retryPatterns: mkBucket(['Rare', 'Occasional', 'Frequent']),
      resourceSignature: mkBucket(['Light', 'Medium', 'Heavy']),
    };

    for (const [name, jobs] of this.#history.entries()) {
      const success = jobs.filter(j => j.state === 'COMPLETED').length;
      const total = jobs.length;

      // Job Burstiness
      const interval = (jobs.at(-1)?.startedAt.getTime() || 0) - (jobs[0]?.startedAt.getTime() || 0);
      const burstiness = total / (interval / 60000); // jobs per minute
      const burstBucket = burstiness > 2 ? 'Bursty' : burstiness > 1 ? 'Normal' : 'Sparse';
      metrics.jobBurstiness[burstBucket].total += total;
      metrics.jobBurstiness[burstBucket].success += success;

      // Argument Diversity
      const uniqueArgs = new Set(jobs.flatMap(j => j.args.join(' '))).size;
      const argDivBucket = uniqueArgs < 3 ? 'Low' : uniqueArgs <= 5 ? 'Moderate' : 'High';
      metrics.argumentDiversity[argDivBucket].total += total;
      metrics.argumentDiversity[argDivBucket].success += success;

      // Success Stability
      const rate = success / total;
      const stabilityBucket = rate > 0.8 ? 'Stable' : rate > 0.5 ? 'Flaky' : 'Unstable';
      metrics.successStability[stabilityBucket].total += total;
      metrics.successStability[stabilityBucket].success += success;

      // Job Complexity
      const avgArgs = jobs.reduce((sum, j) => sum + j.args.length, 0) / total;
      const complexityBucket = avgArgs <= 1 ? 'Simple' : avgArgs <= 3 ? 'Moderate' : 'Complex';
      metrics.jobComplexity[complexityBucket].total += total;
      metrics.jobComplexity[complexityBucket].success += success;

      // Execution Momentum
      const durations = jobs.filter(j => j.finishedAt).map(j => (j.finishedAt!.getTime() - j.startedAt.getTime()));
      const avgDuration = durations.reduce((a, b) => a + b, 0) / (durations.length || 1);
      const recentDuration = durations.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, durations.length);
      const momentumBucket = recentDuration < avgDuration * 0.8 ? 'Improving' : recentDuration > avgDuration * 1.2 ? 'Degrading' : 'Stable';
      metrics.executionMomentum[momentumBucket].total += total;
      metrics.executionMomentum[momentumBucket].success += success;

      // Retry Patterns
      const retries = jobs.reduce((sum, j) => sum + j.retryCount, 0) / total;
      const retryBucket = retries < 0.5 ? 'Rare' : retries < 1.5 ? 'Occasional' : 'Frequent';
      metrics.retryPatterns[retryBucket].total += total;
      metrics.retryPatterns[retryBucket].success += success;

      // Resource Signature
      const complexityRatio = avgDuration / (avgArgs || 1);
      const resourceBucket = complexityRatio < 2000 ? 'Light' : complexityRatio < 5000 ? 'Medium' : 'Heavy';
      metrics.resourceSignature[resourceBucket].total += total;
      metrics.resourceSignature[resourceBucket].success += success;
    }

    return metrics;
  }
}
