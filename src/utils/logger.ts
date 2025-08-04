/* Simple console logger ‒ mutes output when NODE_ENV === 'test' */

type Level = 'debug' | 'info' | 'warn' | 'error' | 'silent';
const LEVEL: Level =
  process.env.NODE_ENV === 'test'
    ? 'silent'
    : ((process.env.LOG_LEVEL as Level) ?? 'debug');

const rank: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40, silent: 90 };

function log(level: Level, ...args: unknown[]) {
  if (rank[level] < rank[LEVEL]) return;
  const ts = new Date().toISOString();
  // eslint-disable-next-line no-console
  (console as any)[level === 'debug' ? 'log' : level](`[${ts}] [${level.toUpperCase()}]`, ...args);
}

export const logger = {
  debug: (...a: unknown[]) => log('debug', ...a),
  info: (...a: unknown[]) => log('info', ...a),
  warn: (...a: unknown[]) => log('warn', ...a),
  error: (...a: unknown[]) => log('error', ...a),
};
