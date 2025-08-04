import dotenv from 'dotenv-flow'; // Loads .env, .env.local, … before anything else
import { z } from 'zod';

dotenv.config();

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  CONCURRENCY: z.coerce.number().int().positive().default(4),
  LOG_LEVEL: z.string().default('info'),
  JOB_TTL: z.coerce.number().int().positive().default(60), // minutes
});

export const env = EnvSchema.parse(process.env);
