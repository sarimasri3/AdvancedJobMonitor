export type JobState =
  | 'NEW' | 'RUNNING' | 'COMPLETED'
  | 'FAILED' | 'RETRIED' | 'RETRY_FAILED';

export interface JobRecord {
  id: string;
  name: string;
  args: string[];
  pid: number | null;
  state: JobState;
  startedAt: Date;
  finishedAt?: Date;
  retryCount: number;
  exitCode?: number | null;
}

export interface Bucket { total: number; success: number }

export interface MetricSnapshot {
  total: number;
  successRate: number;

  jobBurstiness: Record<'Sparse'|'Normal'|'Bursty', Bucket>;
  argumentDiversity: Record<'Low'|'Moderate'|'High', Bucket>;
  successStability: Record<'Stable'|'Flaky'|'Unstable', Bucket>;
  jobComplexity: Record<'Simple'|'Moderate'|'Complex', Bucket>;
  executionMomentum: Record<'Improving'|'Stable'|'Degrading', Bucket>;
  retryPatterns: Record<'Rare'|'Occasional'|'Frequent', Bucket>;
  resourceSignature: Record<'Light'|'Medium'|'Heavy', Bucket>;
}
