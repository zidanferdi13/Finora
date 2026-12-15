import { z } from 'zod';

const boolString = z.enum(['true', 'false']).default('false').transform((v) => v === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().min(1).optional(),
    APP_ORIGIN: z.string().url().default('http://localhost:5173'),
    CSRF_SECRET: z.string().min(32, 'CSRF_SECRET must be at least 32 characters').optional(),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).default(168),
    SESSION_IDLE_HOURS: z.coerce.number().int().min(1).default(72),
    ALLOW_PUBLIC_REGISTRATION: boolString,
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    LOGIN_RATE_LIMIT_WINDOW_MINUTES: z.coerce.number().int().min(1).default(15),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (!env.CSRF_SECRET) {
        ctx.addIssue({ code: 'custom', path: ['CSRF_SECRET'], message: 'required in production' });
      }
      if (!env.DATABASE_URL) {
        ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'required in production' });
      }
      if (!env.APP_ORIGIN.startsWith('https://')) {
        ctx.addIssue({ code: 'custom', path: ['APP_ORIGIN'], message: 'must be https:// in production' });
      }
    }
  });

type ParsedEnv = z.infer<typeof envSchema>;
export type Env = Omit<ParsedEnv, 'CSRF_SECRET'> & { CSRF_SECRET: string };

/** Validates environment variables once at startup; throws with a readable message on failure. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const data = parsed.data;
  // Outside production a missing secret is replaced by a per-process random one (sessions then
  // do not survive restarts' CSRF tokens, which is acceptable for development only).
  const csrfSecret = data.CSRF_SECRET ?? crypto.randomUUID() + crypto.randomUUID();
  return { ...data, CSRF_SECRET: csrfSecret };
}

export const isSecureOrigin = (env: Pick<Env, 'APP_ORIGIN'>): boolean =>
  env.APP_ORIGIN.startsWith('https://');
