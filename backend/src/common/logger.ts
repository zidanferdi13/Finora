/**
 * Minimal structured logger. Callers must only pass sanitized context: never request bodies,
 * cookies, tokens, or passwords.
 */
type Level = 'info' | 'warn' | 'error';

export interface Logger {
  info(msg: string, ctx?: Record<string, unknown>): void;
  warn(msg: string, ctx?: Record<string, unknown>): void;
  error(msg: string, ctx?: Record<string, unknown>): void;
}

export function createLogger(silent: boolean): Logger {
  const write = (level: Level, msg: string, ctx: Record<string, unknown> = {}): void => {
    if (silent) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...ctx });
    (level === 'error' ? process.stderr : process.stdout).write(line + '\n');
  };
  return {
    info: (m, c) => write('info', m, c),
    warn: (m, c) => write('warn', m, c),
    error: (m, c) => write('error', m, c),
  };
}
