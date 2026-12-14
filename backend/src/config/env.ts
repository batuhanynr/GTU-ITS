import { z } from 'zod';

// Boot-time environment contract. Called from index.js before the server listens,
// so a misconfigured deploy fails fast with a clear message instead of starting in
// an unsafe state (e.g. a missing or trivially guessable JWT secret).
const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required.'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters.'),
  NODE_ENV: z.string().optional(),
  CLIENT_URL: z.string().optional(),
  PORT: z.string().optional(),
  JWT_EXPIRE: z.string().optional(),
});

export type AppEnv = z.infer<typeof schema>;

export class EnvError extends Error {}

// Throws EnvError on an invalid environment; the caller decides how to exit.
export function validateEnv(env: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(i => `  - ${i.path.join('.') || 'env'}: ${i.message}`).join('\n');
    throw new EnvError(`Invalid environment configuration:\n${issues}`);
  }
  // A short secret is a real risk in production; require a strong one there.
  if (parsed.data.NODE_ENV === 'production' && parsed.data.JWT_SECRET.length < 32) {
    throw new EnvError('JWT_SECRET must be at least 32 characters in production.');
  }
  return parsed.data;
}
